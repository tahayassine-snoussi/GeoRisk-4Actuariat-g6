package tn.esprit.policyservice.service.impl;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.policyservice.client.PropertyClient;
import tn.esprit.policyservice.client.ProprietaireRef;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.messaging.PolicyIssuedEvent;
import tn.esprit.policyservice.repository.PolicyRepository;
import tn.esprit.policyservice.service.interfaces.IPolicyService;
import tn.esprit.policyservice.web.dto.CoverageResponse;
import tn.esprit.policyservice.web.dto.PolicyPatchRequest;
import tn.esprit.policyservice.web.dto.PolicyProposalRequest;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@Transactional
public class PolicyServiceImpl implements IPolicyService {

    /** Statuts terminaux : plus aucune modification possible. */
    private static final Set<PolicyStatus> TERMINAL =
            EnumSet.of(PolicyStatus.REFUSED, PolicyStatus.EXPIRED, PolicyStatus.CANCELLED);

    /** Transitions de statut autorisées (les autres renvoient 409). */
    private static final Map<PolicyStatus, Set<PolicyStatus>> ALLOWED = new EnumMap<>(Map.of(
            PolicyStatus.PROPOSED, EnumSet.of(PolicyStatus.ACTIVE, PolicyStatus.REFUSED, PolicyStatus.CANCELLED),
            PolicyStatus.ACTIVE, EnumSet.of(PolicyStatus.CANCELLED, PolicyStatus.EXPIRED),
            PolicyStatus.REFUSED, EnumSet.noneOf(PolicyStatus.class),
            PolicyStatus.EXPIRED, EnumSet.noneOf(PolicyStatus.class),
            PolicyStatus.CANCELLED, EnumSet.noneOf(PolicyStatus.class)));

    private final PolicyRepository repository;
    private final ApplicationEventPublisher events;
    private final PropertyClient properties;

    public PolicyServiceImpl(PolicyRepository repository, ApplicationEventPublisher events,
                             PropertyClient properties) {
        this.repository = repository;
        this.events = events;
        this.properties = properties;
    }

    @Override
    public PolicyResponse createProposal(PolicyProposalRequest request, Jwt caller, boolean admin) {
        if (request.getEndDate().isBefore(request.getStartDate())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "endDate doit être postérieure à startDate");
        }
        if (repository.existsByQuoteId(request.getQuoteId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Une police existe déjà pour ce devis");
        }
        Policy policy = request.toEntity();
        if (admin) {
            // ADMIN : propriétaire du corps, rattaché à son compte Keycloak pour qu'il voie sa police
            ProprietaireRef owner = properties.byId(request.getProprietaireId(), caller.getTokenValue());
            policy.setKeycloakUserId(owner.keycloakUserId());
        } else {
            // CLIENT : le propriétaire vient du jeton, jamais du corps
            ProprietaireRef me = properties.me(caller.getTokenValue());
            if (request.getProprietaireId() != null && !request.getProprietaireId().equals(me.idProprietaire())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Vous ne pouvez créer une police que pour vous-même");
            }
            policy.setProprietaireId(me.idProprietaire());
            policy.setKeycloakUserId(caller.getSubject());
        }
        policy.setPolicyNumber("POL-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase());
        policy.setStatus(PolicyStatus.PROPOSED);
        return PolicyResponse.from(repository.save(policy));
    }

    @Override
    @Transactional(readOnly = true)
    public PolicyResponse findById(Long id, String ownerKeycloakId) {
        Policy policy = getOrThrow(id);
        // Police d'un autre client : 404 (on ne révèle pas qu'elle existe)
        if (ownerKeycloakId != null && !ownerKeycloakId.equals(policy.getKeycloakUserId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Police introuvable : " + id);
        }
        return PolicyResponse.from(policy);
    }

    @Override
    @Transactional(readOnly = true)
    public List<PolicyResponse> search(Long proprietaireId, Long proprieteId, PolicyStatus status, String zoneId,
                                       String ownerKeycloakId) {
        String zone = (zoneId == null || zoneId.isBlank()) ? null : zoneId.trim();
        return repository.search(proprietaireId, proprieteId, status, zone, ownerKeycloakId).stream()
                .map(PolicyResponse::from)
                .toList();
    }

    @Override
    public PolicyResponse patch(Long id, PolicyPatchRequest request) {
        Policy policy = getOrThrow(id);
        PolicyStatus current = policy.getStatus();
        if (TERMINAL.contains(current)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Police " + current + " : modification impossible");
        }
        PolicyStatus target = request.getStatus();
        if (target != null && target != current && !ALLOWED.get(current).contains(target)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Transition de statut interdite : " + current + " vers " + target
                            + " (autorisées : " + ALLOWED.get(current) + ")");
        }
        if (request.getAnnualPremium() != null) policy.setAnnualPremium(request.getAnnualPremium());
        if (request.getCoverageLimit() != null) policy.setCoverageLimit(request.getCoverageLimit());
        if (request.getDeductible() != null) policy.setDeductible(request.getDeductible());
        if (target != null) policy.setStatus(target);
        Policy saved = repository.save(policy);

        // Police émise : PROPOSED -> ACTIVE, une seule fois. Publiée sur RabbitMQ après le commit.
        if (current == PolicyStatus.PROPOSED && target == PolicyStatus.ACTIVE) {
            events.publishEvent(new PolicyIssuedEvent(UUID.randomUUID().toString(), saved.getId(),
                    saved.getPolicyNumber(), saved.getProprieteId(), saved.getProprietaireId(),
                    saved.getQuoteId()));
        }
        return PolicyResponse.from(saved);
    }

    @Override
    @Transactional(readOnly = true)
    public CoverageResponse getCoverage(Long id) {
        return CoverageResponse.from(getOrThrow(id));
    }

    @Override
    @Transactional(readOnly = true)
    public List<PolicyResponse> findByZoneAndStatus(String zoneId, PolicyStatus status) {
        return repository.findByZoneIdAndStatus(zoneId, status).stream()
                .map(PolicyResponse::from)
                .toList();
    }

    private Policy getOrThrow(Long id) {
        return repository.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Police introuvable : " + id));
    }
}