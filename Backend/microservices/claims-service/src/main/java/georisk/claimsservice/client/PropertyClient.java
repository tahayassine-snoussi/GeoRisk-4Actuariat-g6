package georisk.claimsservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.http.HttpHeaders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;

import java.util.List;

/**
 * Appels à property-service (MS1) avec le jeton de l'utilisateur relayé (comme policy-service) :
 * property-service applique ses propres règles (un CLIENT ne lit que son profil, la liste est ADMIN).
 */
@FeignClient(name = "property-service", contextId = "propertyClient")
public interface PropertyClient {

    /** Profil du client connecté : son idProprietaire et son keycloakUserId. */
    @GetMapping("/api/proprietaires/me")
    ProprietaireRef me(@RequestHeader(HttpHeaders.AUTHORIZATION) String bearer);

    /** Tous les propriétaires (jeton ADMIN obligatoire). */
    @GetMapping("/api/proprietaires")
    List<ProprietaireRef> all(@RequestHeader(HttpHeaders.AUTHORIZATION) String bearer);
}