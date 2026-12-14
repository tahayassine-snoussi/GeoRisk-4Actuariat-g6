package georisk.propertyservice.service.impl;

import java.net.URI;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;

import georisk.propertyservice.config.KeycloakProperties;
import georisk.propertyservice.service.exception.EmailAlreadyUsedException;
import georisk.propertyservice.service.exception.IdentityProviderException;

@Component
public class KeycloakAdminClient {

    private static final Logger log = LoggerFactory.getLogger(KeycloakAdminClient.class);

    private final RestClient http;
    private final KeycloakProperties props;

    public KeycloakAdminClient(RestClient keycloakRestClient, KeycloakProperties props) {
        this.http = keycloakRestClient;
        this.props = props;
    }

    public String createUser(String email, String prenom, String nom, String password) {
        Map<String, Object> user = Map.of(
                "username", email,
                "email", email,
                "firstName", prenom,
                "lastName", nom,
                "enabled", true,
                "emailVerified", true, // TODO(prod): verify e-mails for real
                "credentials", List.of(Map.of("type", "password", "value", password, "temporary", false)));
        try {
            ResponseEntity<Void> response = http.post()
                    .uri("/admin/realms/{realm}/users", props.realm())
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(user)
                    .retrieve()
                    .toBodilessEntity();
            URI location = response.getHeaders().getLocation();
            if (location == null) {
                throw new IdentityProviderException("Keycloak n'a pas renvoyé l'identifiant de l'utilisateur.", null);
            }
            String path = location.getPath();
            return path.substring(path.lastIndexOf('/') + 1);
        } catch (HttpClientErrorException.Conflict e) {
            throw new EmailAlreadyUsedException(email);
        } catch (RestClientException e) {
            throw new IdentityProviderException("Keycloak est indisponible ou a refusé la création du compte.", e);
        }
    }

    public void deleteUserQuietly(String keycloakUserId) {
        try {
            http.delete()
                    .uri("/admin/realms/{realm}/users/{id}", props.realm(), keycloakUserId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken())
                    .retrieve()
                    .toBodilessEntity();
        } catch (RuntimeException e) {
            log.warn("Could not roll back Keycloak user {}: {}", keycloakUserId, e.getMessage());
        }
    }

    /** Aligne prénom / nom dans Keycloak. Best effort : n'échoue jamais. */
    public void updateUserQuietly(String keycloakUserId, String email, String prenom, String nom) {
        Map<String, Object> user = Map.of(
                "username", email,
                "email", email,
                "firstName", prenom,
                "lastName", nom);
        try {
            http.put()
                    .uri("/admin/realms/{realm}/users/{id}", props.realm(), keycloakUserId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(user)
                    .retrieve()
                    .toBodilessEntity();
        } catch (RuntimeException e) {
            log.warn("Could not update Keycloak user {}: {}", keycloakUserId, e.getMessage());
        }
    }

    /** Supprime l'utilisateur Keycloak. Déjà absent = succès ; autre échec = exception. */
    public void deleteUser(String keycloakUserId) {
        try {
            http.delete()
                    .uri("/admin/realms/{realm}/users/{id}", props.realm(), keycloakUserId)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + adminToken())
                    .retrieve()
                    .toBodilessEntity();
        } catch (HttpClientErrorException.NotFound e) {
            // déjà supprimé : rien à faire
        } catch (RestClientException e) {
            throw new IdentityProviderException(
                    "Keycloak est indisponible : le compte n'a pas pu être supprimé.", e);
        }
    }

    /** Token du compte de service, demandé sur le realm admin (master), pas sur georisk. */
    private String adminToken() {
        MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
        form.add("grant_type", "client_credentials");
        form.add("client_id", props.adminClientId());
        form.add("client_secret", props.adminClientSecret());
        Map<String, Object> body = http.post()
                .uri("/realms/{realm}/protocol/openid-connect/token", props.adminRealm())
                .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                .body(form)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() { });
        if (body == null || body.get("access_token") == null) {
            throw new IdentityProviderException("Keycloak n'a pas délivré de jeton d'administration.", null);
        }
        return body.get("access_token").toString();
    }
}