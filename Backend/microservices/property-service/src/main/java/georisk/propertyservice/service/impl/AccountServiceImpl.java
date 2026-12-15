package georisk.propertyservice.service.impl;

import java.util.List;
import java.util.Optional;

import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.domain.entities.Propriete;
import georisk.propertyservice.repository.ProprietaireRepository;
import georisk.propertyservice.repository.ProprieteRepository;
import georisk.propertyservice.service.exception.EmailAlreadyUsedException;
import georisk.propertyservice.service.interfaces.AccountService;
import georisk.propertyservice.web.dto.ProfileUpdateRequest;
import georisk.propertyservice.web.dto.RegisterRequest;

@Service
public class AccountServiceImpl implements AccountService {

    private final ProprietaireRepository proprietaires;
    private final ProprieteRepository proprietes;
    private final KeycloakAdminClient keycloak;

    public AccountServiceImpl(ProprietaireRepository proprietaires,
                              ProprieteRepository proprietes,
                              KeycloakAdminClient keycloak) {
        this.proprietaires = proprietaires;
        this.proprietes = proprietes;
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

    @Override
    @Transactional
    public Proprietaire updateProfile(Jwt jwt, ProfileUpdateRequest request) {
        Proprietaire p = currentOwner(jwt);

        String photo = request.photo();
        if (photo != null && !photo.isBlank()
                && !photo.matches("^data:image/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Format de photo invalide.");
        }

        p.setPrenom(request.prenom().trim());
        p.setNom(request.nom().trim());
        p.setTelephone(request.telephone().trim());
        p.setPhoto(photo == null || photo.isBlank() ? null : photo);
        Proprietaire saved = proprietaires.save(p);

        // Garde le nom affiché dans Keycloak aligné (sans bloquer le profil si Keycloak est indisponible).
        if (saved.getKeycloakUserId() != null) {
            keycloak.updateUserQuietly(saved.getKeycloakUserId(), saved.getEmail(),
                    saved.getPrenom(), saved.getNom());
        }
        return saved;
    }

    @Override
    @Transactional
    public void deleteAccount(Jwt jwt) {
        Proprietaire p = currentOwner(jwt);

        List<Propriete> logements = proprietes.findByProprietaire_IdProprietaire(p.getIdProprietaire());
        if (logements.stream().anyMatch(l -> l.getQuoteId() != null)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Suppression impossible : au moins un logement est lié à un devis.");
        }

        proprietes.deleteAll(logements);
        proprietaires.delete(p);
        proprietaires.flush();

        // En dernier : si Keycloak refuse, l'exception annule toute la transaction.
        if (p.getKeycloakUserId() != null) {
            keycloak.deleteUser(p.getKeycloakUserId());
        }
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
