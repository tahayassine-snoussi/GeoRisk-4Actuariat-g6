package georisk.claimsservice.service.impl;

import feign.FeignException;
import feign.RetryableException;
import georisk.claimsservice.client.PolicyClient;
import georisk.claimsservice.client.PropertyClient;
import georisk.claimsservice.client.ProprietaireRef;
import georisk.claimsservice.domain.entities.Claim;
import georisk.claimsservice.domain.enums.ClaimOrigin;
import georisk.claimsservice.domain.enums.ClaimStatus;
import georisk.claimsservice.messaging.ClaimEventPublisher;
import georisk.claimsservice.messaging.HazardAlertIssuedEvent;
import georisk.claimsservice.repository.ClaimRepository;
import georisk.claimsservice.security.CurrentUser;
import georisk.claimsservice.service.interfaces.IClaimService;
import georisk.claimsservice.web.dto.ClaimDetailsResponse;
import georisk.claimsservice.web.dto.CoverageDto;
import georisk.claimsservice.web.dto.PolicyDto;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.List;
import java.util.UUID;
import java.util.function.Supplier;

@Slf4j
@Service
@RequiredArgsConstructor
public class ClaimServiceImpl implements IClaimService {

    private final ClaimRepository claimRepository;
    private final PolicyClient policyClient;
    private final PropertyClient propertyClient;
    private final ClaimEventPublisher eventPublisher;

    // ------------------------------------------------------------------
    // CRUD
    // ------------------------------------------------------------------

    @Override
    public List<Claim> retrieveAllClaims(CurrentUser user) {
        // ADMIN : tout ; CLIENT : seulement ses sinistres (claim "sub" du jeton)
        return user.admin()
                ? claimRepository.findAllByOrderByIdDesc()
                : claimRepository.findByKeycloakUserIdOrderByIdDesc(user.keycloakUserId());
    }

    @Override
    public List<Claim> retrieveMyClaims(CurrentUser user) {
        return claimRepository.findByKeycloakUserIdOrderByIdDesc(user.keycloakUserId());
    }

    @Override
    public Claim retrieveClaim(Long id, CurrentUser user) {
        Claim claim = retrieveClaim(id); // 404 si absent
        if (!user.admin() && !user.keycloakUserId().equals(claim.getKeycloakUserId())) {
            // 404 et non 403 : on ne révèle pas qu'un sinistre d'un autre client existe
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Claim " + id + " introuvable");
        }
        return claim;
    }

    @Override
    public Claim retrieveClaim(Long id) {
        return claimRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Claim " + id + " introuvable"));
    }

    /**
     * Déclaration d'un sinistre avec les règles métier :
     * R1 - la date du sinistre ne peut pas être dans le futur            -> 400
     * R2 - un seul sinistre par couple (alerte, police)                   -> 409
     * R3 - la police doit exister chez policy-service (appel S6)          -> 404
     * R4 - la police doit être ACTIVE                                     -> 409
     * R5 - la date du sinistre doit être dans la période de la police     -> 409
     * R6 - plafond et franchise sont recopiés depuis la police (pas du client)
     * R7 - le propriétaire vient du jeton pour un CLIENT (jamais du corps), du corps pour un ADMIN
     * R8 - la police doit appartenir à ce propriétaire                    -> 404 (CLIENT), 409 (ADMIN)
     * R9 - la zone est celle de la police (jamais celle du corps)
     * Repli : policy-service indisponible -> sinistre enregistré en PENDING_CHECK
     */
    @Override
    public Claim addClaim(Claim claim, CurrentUser user) {
        claim.setId(null);

        // R1 : pas de sinistre dans le futur
        if (claim.getIncidentDate().isAfter(LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La date du sinistre (" + claim.getIncidentDate() + ") ne peut pas être dans le futur");
        }

        // Numéro du sinistre
        if (claim.getClaimNumber() == null || claim.getClaimNumber().isBlank()) {
            claim.setClaimNumber(generateClaimNumber());
        } else if (claimRepository.existsByClaimNumber(claim.getClaimNumber())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le numéro " + claim.getClaimNumber() + " existe déjà");
        }

        // R2 : un seul pré-sinistre par couple (alerte, police)
        if (claim.getAlertId() != null
                && claimRepository.existsByAlertIdAndPolicyId(claim.getAlertId(), claim.getPolicyId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Un sinistre existe déjà pour l'alerte " + claim.getAlertId()
                            + " et la police " + claim.getPolicyId());
        }

        // R7 : rattacher le sinistre à son propriétaire (idProprietaire + keycloakUserId)
        assignOwner(claim, user);

        if (claim.getOrigin() == null) {
            claim.setOrigin(claim.getAlertId() != null
                    ? ClaimOrigin.ALERT_PREOPEN
                    : ClaimOrigin.OWNER_DECLARATION);
        }

        // Ces champs sont gérés par le cycle de vie, jamais par le client à la création
        claim.setApprovedAmount(null);
        claim.setPaidAmount(null);
        claim.setPaidAt(null);
        claim.setRejectionReason(null);

        try {
            // S6 : appel synchrone vers policy-service
            // (si la police n'existe pas : FeignException.NotFound -> 404 via GlobalExceptionHandler)
            CoverageDto coverage = policyClient.getCoverage(claim.getPolicyId());

            // R8 : avant R4 et R5, pour ne pas révéler le statut ni les dates de la police d'un autre client
            if (!belongsToOwner(claim, coverage)) {
                throw new ResponseStatusException(user.admin() ? HttpStatus.CONFLICT : HttpStatus.NOT_FOUND,
                        notOwnedMessage(claim));
            }

            // R4 et R5
            String problem = coverageProblem(claim, coverage);
            if (problem != null) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, problem);
            }

            // R6 et R9 : copie du plafond, de la franchise et de la zone de la police
            applyCoverage(claim, coverage);
            claim.setStatus(claim.getOrigin() == ClaimOrigin.ALERT_PREOPEN
                    ? ClaimStatus.PRE_OPENED
                    : ClaimStatus.DECLARED);

        } catch (FeignException e) {
            if (!isPolicyServiceUnavailable(e)) {
                throw e; // 404 (police introuvable) ou 502 (réponse illisible)
            }
            // Repli du dossier technique : MS2 indisponible -> PENDING_CHECK
            log.warn("policy-service indisponible, sinistre mis en PENDING_CHECK : {}", e.getMessage());
            claim.setCoverageLimit(null);
            claim.setDeductible(null);
            claim.setZoneId(null); // R9 : remplie par la revérification
            claim.setStatus(ClaimStatus.PENDING_CHECK);
        }

        return claimRepository.save(claim);
    }

    @Override
    public Claim updateClaim(Long id, Claim claim) {
        Claim existing = retrieveClaim(id);
        ClaimStatus previousStatus = existing.getStatus();

        // claimNumber et expertise ne sont jamais modifiés par un update
        existing.setPolicyId(claim.getPolicyId());
        existing.setProprietaireId(claim.getProprietaireId());
        existing.setZoneId(claim.getZoneId());
        existing.setAlertId(claim.getAlertId());
        existing.setIncidentDate(claim.getIncidentDate());
        existing.setEstimatedDamage(claim.getEstimatedDamage());
        existing.setCoverageLimit(claim.getCoverageLimit());
        existing.setDeductible(claim.getDeductible());
        existing.setApprovedAmount(claim.getApprovedAmount());
        existing.setPaidAmount(claim.getPaidAmount());
        existing.setPaidAt(claim.getPaidAt());
        existing.setRejectionReason(claim.getRejectionReason());
        if (claim.getOrigin() != null) {
            existing.setOrigin(claim.getOrigin());
        }
        if (claim.getStatus() != null) {
            existing.setStatus(claim.getStatus());
        }
        if (existing.getStatus() == ClaimStatus.PAID && existing.getPaidAt() == null) {
            existing.setPaidAt(LocalDateTime.now());
        }
        Claim saved = claimRepository.save(existing);
        // Changement de statut fait par l'ADMIN avec PUT : publier les mêmes événements que les PATCH
        publishStatusEvent(previousStatus, saved);
        return saved;
    }

    // ------------------------------------------------------------------
    // Cycle de vie : confirmer / écarter un pré-sinistre, payer
    // ------------------------------------------------------------------

    @Override
    public Claim confirmPreClaim(Long id, CurrentUser user) {
        Claim claim = retrieveClaim(id, user); // 404 si ce n'est pas son sinistre
        requireStatus(claim, ClaimStatus.PRE_OPENED, "confirmé");
        claim.setStatus(ClaimStatus.DECLARED);
        return claimRepository.save(claim);
    }

    @Override
    public Claim dismissPreClaim(Long id, CurrentUser user) {
        Claim claim = retrieveClaim(id, user);
        requireStatus(claim, ClaimStatus.PRE_OPENED, "écarté");
        claim.setStatus(ClaimStatus.DISMISSED);
        Claim saved = claimRepository.save(claim);
        eventPublisher.publishPreclaimDismissed(saved); // après l'enregistrement en base
        return saved;
    }

    /** Paiement simulé (dossier technique) : ACCEPTED -> PAID, montant payé = montant accordé. */
    @Override
    public Claim payClaim(Long id) {
        Claim claim = retrieveClaim(id);
        requireStatus(claim, ClaimStatus.ACCEPTED, "payé");
        if (claim.getApprovedAmount() == null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le sinistre " + id + " n'a pas de montant accordé (approvedAmount)");
        }
        claim.setPaidAmount(claim.getApprovedAmount());
        claim.setPaidAt(LocalDateTime.now());
        claim.setStatus(ClaimStatus.PAID);
        Claim saved = claimRepository.save(claim);
        eventPublisher.publishClaimSettled(saved); // après l'enregistrement en base
        return saved;
    }

    // ------------------------------------------------------------------
    // Communication asynchrone : hazard.alert.issued (niveau RED)
    // ------------------------------------------------------------------

    /**
     * Un pré-sinistre PRE_OPENED par police ACTIVE de la zone (appel S7).
     * Idempotent : le même message reçu 2 fois (ou ORANGE puis RED) ne crée pas de doublon.
     * Si policy-service est indisponible, l'exception Feign remonte au listener :
     * le message est rejoué 3 fois puis envoyé dans la file d'erreurs (DLQ).
     */
    @Override
    public int openPreClaims(HazardAlertIssuedEvent event) {
        List<PolicyDto> policies = policyClient.getPolicies(event.zoneId(), "ACTIVE"); // S7
        LocalDate incidentDate = event.validFrom() != null
                ? event.validFrom().toLocalDate()
                : LocalDate.now();

        int created = 0;
        for (PolicyDto policy : policies) {
            if (claimRepository.existsByAlertIdAndPolicyId(event.alertId(), policy.id())) {
                continue; // déjà ouvert pour ce couple (alerte, police)
            }
            Claim claim = new Claim();
            claim.setClaimNumber(generateClaimNumber());
            claim.setPolicyId(policy.id());
            claim.setProprietaireId(policy.proprietaireId());
            claim.setKeycloakUserId(policy.keycloakUserId()); // pour « Mes sinistres » (null si MS2 ne l'envoie pas)
            claim.setZoneId(event.zoneId());
            claim.setAlertId(event.alertId());
            claim.setOrigin(ClaimOrigin.ALERT_PREOPEN);
            claim.setIncidentDate(incidentDate);
            claim.setCoverageLimit(policy.coverageLimit());   // R6
            claim.setDeductible(policy.deductible());
            claim.setStatus(ClaimStatus.PRE_OPENED);
            claimRepository.save(claim);
            created++;
        }
        return created;
    }

    @Override
    public void removeClaim(Long id) {
        // la cascade (CascadeType.ALL) supprime aussi l'expertise liée
        claimRepository.delete(retrieveClaim(id));
    }

    // ------------------------------------------------------------------
    // Appels synchrones vers policy-service (les erreurs Feign remontent
    // jusqu'au GlobalExceptionHandler : 404, 502 ou 503)
    // ------------------------------------------------------------------

    @Override
    public CoverageDto retrievePolicyCoverage(Long policyId) {
        return policyClient.getCoverage(policyId);
    }

    @Override
    public List<PolicyDto> retrieveActivePolicies(String zoneId) {
        return policyClient.getPolicies(zoneId, "ACTIVE");
    }

    @Override
    public ClaimDetailsResponse retrieveClaimDetails(Long id, CurrentUser user) {
        Claim claim = retrieveClaim(id, user);
        CoverageDto coverage = policyClient.getCoverage(claim.getPolicyId());
        return new ClaimDetailsResponse(claim, coverage);
    }

    @Override
    public List<Claim> retrieveClaimsByProprietaire(Long proprietaireId) {
        return claimRepository.findByProprietaireIdOrderByIdDesc(proprietaireId);
    }

    // ------------------------------------------------------------------
    // Repli PENDING_CHECK : revérification par la tâche planifiée
    // PENDING_CHECK -> DECLARED si couvert, REJECTED sinon
    // ------------------------------------------------------------------

    @Override
    public int recheckPendingClaims() {
        List<Claim> pendingClaims = claimRepository.findByStatus(ClaimStatus.PENDING_CHECK);
        int updated = 0;

        for (Claim claim : pendingClaims) {
            try {
                CoverageDto coverage = policyClient.getCoverage(claim.getPolicyId());
                String problem = belongsToOwner(claim, coverage)
                        ? coverageProblem(claim, coverage)
                        : notOwnedMessage(claim);
                if (problem == null) {
                    applyCoverage(claim, coverage);
                    claim.setStatus(ClaimStatus.DECLARED);
                } else {
                    claim.setStatus(ClaimStatus.REJECTED);
                    claim.setRejectionReason(problem);
                }
                claimRepository.save(claim);
                updated++;

            } catch (FeignException.NotFound e) {
                claim.setStatus(ClaimStatus.REJECTED);
                claim.setRejectionReason("La police " + claim.getPolicyId() + " n'existe pas");
                claimRepository.save(claim);
                updated++;

            } catch (FeignException e) {
                if (isPolicyServiceUnavailable(e)) {
                    log.warn("policy-service toujours indisponible, nouvelle tentative plus tard");
                    break; // inutile d'essayer les autres sinistres maintenant
                }
                log.error("Réponse inattendue de policy-service pour le sinistre {} : {}",
                        claim.getId(), e.getMessage());
            }
        }
        return updated;
    }

    // ------------------------------------------------------------------
    // Méthodes utilitaires
    // ------------------------------------------------------------------

    /**
     * R7 : CLIENT -> son profil lu chez property-service avec son propre jeton (GET /api/proprietaires/me).
     * ADMIN -> le proprietaireId du corps, relié à son compte Keycloak pour que le client voie le sinistre.
     */
    private void assignOwner(Claim claim, CurrentUser user) {
        if (user.admin()) {
            if (claim.getProprietaireId() == null) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                        "proprietaireId est obligatoire pour un sinistre créé par un administrateur");
            }
            ProprietaireRef owner = callPropertyService(() -> propertyClient.all(user.bearer())).stream()
                    .filter(p -> claim.getProprietaireId().equals(p.idProprietaire()))
                    .findFirst()
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                            "Propriétaire " + claim.getProprietaireId() + " introuvable"));
            claim.setKeycloakUserId(owner.keycloakUserId());
            return;
        }
        ProprietaireRef me = callPropertyService(() -> propertyClient.me(user.bearer()));
        if (claim.getProprietaireId() != null && !claim.getProprietaireId().equals(me.idProprietaire())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "Vous ne pouvez déclarer un sinistre que pour vous-même");
        }
        claim.setProprietaireId(me.idProprietaire());
        claim.setKeycloakUserId(user.keycloakUserId());
    }

    /** Erreurs de property-service traduites en messages clairs (et non « policy-service indisponible »). */
    private <T> T callPropertyService(Supplier<T> call) {
        try {
            T result = call.get();
            if (result == null) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Service des propriétaires indisponible, réessayez plus tard");
            }
            return result;
        } catch (FeignException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "Profil propriétaire introuvable : terminez votre inscription");
        } catch (FeignException.Forbidden | FeignException.Unauthorized e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé au profil propriétaire");
        } catch (FeignException e) {
            log.warn("Appel property-service en échec : {}", e.getMessage());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Service des propriétaires indisponible, réessayez plus tard");
        }
    }

    /** R8 : la police est-elle celle du propriétaire du sinistre ? (non si MS2 n'envoie pas le propriétaire) */
    private boolean belongsToOwner(Claim claim, CoverageDto coverage) {
        return coverage.proprietaireId() != null
                && coverage.proprietaireId().equals(claim.getProprietaireId());
    }

    private String notOwnedMessage(Claim claim) {
        return "La police " + claim.getPolicyId() + " est introuvable parmi les contrats de ce propriétaire";
    }

    /** Retourne la raison du refus, ou null si la police couvre le sinistre (R4, R5). */
    private String coverageProblem(Claim claim, CoverageDto coverage) {
        if (!"ACTIVE".equals(coverage.status())) {
            return "La police " + claim.getPolicyId() + " n'est pas active (statut : "
                    + coverage.status() + ")";
        }
        LocalDate incident = claim.getIncidentDate();
        if ((coverage.startDate() != null && incident.isBefore(coverage.startDate()))
                || (coverage.endDate() != null && incident.isAfter(coverage.endDate()))) {
            return "La date du sinistre (" + incident + ") est hors de la période de couverture ("
                    + coverage.startDate() + " -> " + coverage.endDate() + ")";
        }
        return null;
    }

    /** 409 si le sinistre n'est pas dans le statut attendu pour cette action. */
    private void requireStatus(Claim claim, ClaimStatus expected, String action) {
        if (claim.getStatus() != expected) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le sinistre " + claim.getId() + " ne peut pas être " + action
                            + " : statut " + claim.getStatus() + " (attendu : " + expected + ")");
        }
    }

    /** Événements RabbitMQ selon le changement de statut (utilisé par le PUT ADMIN). */
    private void publishStatusEvent(ClaimStatus previous, Claim claim) {
        if (previous != ClaimStatus.PAID && claim.getStatus() == ClaimStatus.PAID) {
            eventPublisher.publishClaimSettled(claim);
        } else if (previous == ClaimStatus.PRE_OPENED && claim.getStatus() == ClaimStatus.DISMISSED) {
            eventPublisher.publishPreclaimDismissed(claim);
        }
    }

    /** R6 et R9 : copie du plafond, de la franchise et de la zone de la police dans le sinistre. */
    private void applyCoverage(Claim claim, CoverageDto coverage) {
        claim.setCoverageLimit(coverage.coverageLimit());
        claim.setDeductible(coverage.deductible());
        // Zone de la police : MS5 en a besoin pour claim.settled et claim.preclaim.dismissed
        claim.setZoneId(coverage.zoneId());
    }

    /** policy-service arrêté, absent d'Eureka, trop lent ou en erreur serveur. */
    private boolean isPolicyServiceUnavailable(FeignException e) {
        return e instanceof RetryableException || e.status() == -1 || e.status() >= 500;
    }

    private String generateClaimNumber() {
        String number;
        do {
            number = "CLM-" + Year.now().getValue() + "-"
                    + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        } while (claimRepository.existsByClaimNumber(number));
        return number;
    }
}