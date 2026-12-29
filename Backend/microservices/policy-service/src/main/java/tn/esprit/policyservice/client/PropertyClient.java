package tn.esprit.policyservice.client;

import lombok.extern.slf4j.Slf4j;
import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.util.Arrays;

/**
 * Appels à property-service (MS1) avec le jeton de l'appelant relayé :
 * property-service applique ses propres règles (un CLIENT ne lit que son profil).
 */
@Slf4j
@Component
public class PropertyClient {

    private static final String UNAVAILABLE = "Service des propriétaires indisponible, réessayez plus tard";

    private final RestClient http;

    public PropertyClient(@LoadBalanced RestClient.Builder loadBalancedRestClientBuilder) {
        this.http = loadBalancedRestClientBuilder.baseUrl("http://property-service").build();
    }

    /** Profil du client connecté (GET /api/proprietaires/me). */
    public ProprietaireRef me(String bearerToken) {
        return get("/api/proprietaires/me", bearerToken);
    }

    /**
     * Propriétaire par id, appel fait avec un jeton ADMIN.
     * property-service réserve GET /api/proprietaires/{id} au propriétaire lui-même :
     * on passe donc par la liste GET /api/proprietaires (ADMIN uniquement).
     */
    public ProprietaireRef byId(Long id, String bearerToken) {
        ProprietaireRef[] all = call("/api/proprietaires", bearerToken, ProprietaireRef[].class);
        return Arrays.stream(all)
                .filter(p -> id.equals(p.idProprietaire()))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Propriétaire introuvable : " + id));
    }

    private ProprietaireRef get(String path, String bearerToken) {
        ProprietaireRef ref = call(path, bearerToken, ProprietaireRef.class);
        if (ref.idProprietaire() == null) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        }
        return ref;
    }

    private <T> T call(String path, String bearerToken, Class<T> type) {
        try {
            log.info("[PropertyClient#call] ---> GET http://property-service{}", path); // même format que les logs Feign
            T body = http.get()
                    .uri(path)
                    .header(HttpHeaders.AUTHORIZATION, "Bearer " + bearerToken)
                    .retrieve()
                    .body(type);
            log.info("[PropertyClient#call] <--- HTTP/1.1 200");
            if (body == null) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
            }
            return body;
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Propriétaire introuvable");
        } catch (HttpClientErrorException.Forbidden e) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé au propriétaire");
        } catch (RestClientException | IllegalStateException e) {
            // Service absent d'Eureka, timeout, 5xx, 401...
            log.warn("Appel property-service {} en échec : {}", path, e.getMessage());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, UNAVAILABLE);
        }
    }
}
