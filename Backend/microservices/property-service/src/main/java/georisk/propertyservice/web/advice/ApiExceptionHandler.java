package georisk.propertyservice.web.advice;

import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

import georisk.propertyservice.service.exception.EmailAlreadyUsedException;
import georisk.propertyservice.service.exception.IdentityProviderException;
import feign.FeignException;
import feign.RetryableException;
import feign.codec.DecodeException;
/** Answers { "message": "..." } so the Angular app can show the text directly. */
@RestControllerAdvice
public class ApiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<Map<String, String>> validation(MethodArgumentNotValidException e) {
        String message = e.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getDefaultMessage())
                .findFirst()
                .orElse("Données invalides.");
        return body(HttpStatus.BAD_REQUEST, message);
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<Map<String, String>> status(ResponseStatusException e) {
        String reason = e.getReason() != null ? e.getReason() : "Requête invalide.";
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", reason));
    }

    @ExceptionHandler(EmailAlreadyUsedException.class)
    ResponseEntity<Map<String, String>> emailTaken(EmailAlreadyUsedException e) {
        return body(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(IdentityProviderException.class)
    ResponseEntity<Map<String, String>> identityProvider(IdentityProviderException e) {
        log.error("Keycloak error", e);
        return body(HttpStatus.SERVICE_UNAVAILABLE,
                "Le service d'authentification est momentanément indisponible.");
    }

    private static ResponseEntity<Map<String, String>> body(HttpStatus status, String message) {
        return ResponseEntity.status(status).body(Map.of("message", message));
    }
    // Zone introuvable chez MS5
    @ExceptionHandler(FeignException.NotFound.class)
    ResponseEntity<Map<String, String>> remoteNotFound(FeignException.NotFound e) {
        return body(HttpStatus.NOT_FOUND, "Ressource introuvable dans le service de risque.");
    }

    // Réponse JSON illisible pour le DTO
    @ExceptionHandler(DecodeException.class)
    ResponseEntity<Map<String, String>> remoteDecode(DecodeException e) {
        log.error("Réponse illisible de MS5", e);
        return body(HttpStatus.BAD_GATEWAY, "Réponse invalide du service de risque.");
    }

    // Service arrêté ou absent d'Eureka
    @ExceptionHandler(RetryableException.class)
    ResponseEntity<Map<String, String>> remoteDown(RetryableException e) {
        log.warn("MS5 injoignable : {}", e.getMessage());
        return body(HttpStatus.SERVICE_UNAVAILABLE, "Le service de risque est momentanément indisponible.");
    }

    // Toute autre erreur Feign (ex. aucune instance dans Eureka : 503 du load balancer)
    @ExceptionHandler(FeignException.class)
    ResponseEntity<Map<String, String>> remoteOther(FeignException e) {
        log.warn("Erreur Feign : {}", e.getMessage());
        return body(HttpStatus.SERVICE_UNAVAILABLE, "Le service de risque est momentanément indisponible.");
    }
    // Circuit ouvert : on n'appelle même plus le service distant
    @ExceptionHandler(io.github.resilience4j.circuitbreaker.CallNotPermittedException.class)
    ResponseEntity<Map<String, String>> circuitOpen(
            io.github.resilience4j.circuitbreaker.CallNotPermittedException e) {
        log.warn("Circuit ouvert : {}", e.getMessage());
        return body(HttpStatus.SERVICE_UNAVAILABLE,
                "Service momentanément indisponible, réessayez dans quelques secondes.");
    }
}