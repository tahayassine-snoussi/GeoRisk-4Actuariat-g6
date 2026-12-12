package georisk.propertyservice.service.impl;

import java.util.Optional;

import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.repository.ProprietaireRepository;
import georisk.propertyservice.service.exception.EmailAlreadyUsedException;
import georisk.propertyservice.service.interfaces.AccountService;
import georisk.propertyservice.web.dto.RegisterRequest;

@Service
public class AccountServiceImpl implements AccountService {

    private final ProprietaireRepository proprietaires;
    private final KeycloakAdminClient keycloak;

    public AccountServiceImpl(ProprietaireRepository proprietaires, KeycloakAdminClient keycloak) {
        this.proprietaires = proprietaires;
        this.keycloak = keycloak;
    }

    @Override
    public Proprietaire register(RegisterRequest request) {
        String email = request.email().trim().toLowerCase();
        if (proprietaires.existsByEmailIgnoreCase(email)) {
            throw new EmailAlreadyUsedException(email);
        }

        String keycloakUserId = keycloak.createUser(
                email, request.prenom().trim(), request.nom().trim(), request.password());
        try {
            Proprietaire p = new Proprietaire();
            p.setKeycloakUserId(keycloakUserId);
            p.setEmail(email);
            p.setPrenom(request.prenom().trim());
            p.setNom(request.nom().trim());
            p.setTelephone(request.telephone().trim());
            return proprietaires.save(p);
        } catch (RuntimeException e) {
            keycloak.deleteUserQuietly(keycloakUserId);
            throw e;
        }
    }

    @Override
    @Transactional
    public Proprietaire currentOwner(Jwt jwt) {
        return proprietaires.findByKeycloakUserId(jwt.getSubject())
                .orElseGet(() -> linkOrCreate(jwt));
    }

    private Proprietaire linkOrCreate(Jwt jwt) {
        String email = jwt.getClaimAsString("email");
        boolean emailVerified = Boolean.TRUE.equals(jwt.getClaimAsBoolean("email_verified"));

        Optional<Proprietaire> existing = (email != null && emailVerified)
                ? proprietaires.findByEmailIgnoreCase(email).filter(p -> p.getKeycloakUserId() == null)
                : Optional.empty();

        Proprietaire p = existing.orElseGet(() -> {
            Proprietaire created = new Proprietaire();
            created.setEmail(email);
            created.setPrenom(jwt.getClaimAsString("given_name"));
            created.setNom(jwt.getClaimAsString("family_name"));
            return created;
        });
        p.setKeycloakUserId(jwt.getSubject());
        return proprietaires.save(p);
    }
}