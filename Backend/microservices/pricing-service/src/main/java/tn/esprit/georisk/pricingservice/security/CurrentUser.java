package tn.esprit.georisk.pricingservice.security;

import org.springframework.security.core.Authentication;

/**
 * L'utilisateur qui appelle l'API, lu dans son jeton Keycloak.
 * id    = claim "sub" du jeton (même valeur que keycloakUserId envoyé par MS1 dans S2)
 * admin = le jeton porte le rôle ADMIN (ROLE_ADMIN, voir SecurityConfig)
 */
public record CurrentUser(String id, boolean admin) {

    public static CurrentUser from(Authentication authentication) {
        boolean admin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        // Pour un jeton JWT, getName() renvoie le claim "sub"
        return new CurrentUser(authentication.getName(), admin);
    }
}