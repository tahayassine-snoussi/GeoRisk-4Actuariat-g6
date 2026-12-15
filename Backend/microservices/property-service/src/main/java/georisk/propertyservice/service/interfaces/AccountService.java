package georisk.propertyservice.service.interfaces;

import org.springframework.security.oauth2.jwt.Jwt;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.web.dto.ProfileUpdateRequest;
import georisk.propertyservice.web.dto.RegisterRequest;

public interface AccountService {
    Proprietaire register(RegisterRequest request);
    Proprietaire currentOwner(Jwt jwt);

    /** Met à jour nom, prénom, téléphone et photo de l'utilisateur connecté. */
    Proprietaire updateProfile(Jwt jwt, ProfileUpdateRequest request);

    /** Supprime le compte connecté : ses logements, son profil et son utilisateur Keycloak. */
    void deleteAccount(Jwt jwt);
}