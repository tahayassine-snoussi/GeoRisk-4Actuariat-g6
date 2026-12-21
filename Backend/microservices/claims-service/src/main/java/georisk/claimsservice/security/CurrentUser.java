package georisk.claimsservice.security;

import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/**
 * L'utilisateur qui appelle, lu dans son jeton Keycloak (comme CurrentUser de pricing-service).
 *
 * @param keycloakUserId claim "sub" du jeton : identifiant Keycloak de l'utilisateur
 * @param admin          true si le jeton contient le rôle ADMIN
 * @param token          jeton brut, relayé à property-service pour lire le propriétaire (/me)
 */
public record CurrentUser(String keycloakUserId, boolean admin, String token) {

    public static CurrentUser from(JwtAuthenticationToken authentication) {
        boolean admin = authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return new CurrentUser(authentication.getToken().getSubject(), admin,
                authentication.getToken().getTokenValue());
    }

    /** En-tête Authorization à relayer dans un appel Feign. */
    public String bearer() {
        return "Bearer " + token;
    }
}