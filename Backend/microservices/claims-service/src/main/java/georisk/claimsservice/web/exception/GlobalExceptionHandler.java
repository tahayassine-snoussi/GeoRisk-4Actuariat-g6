package georisk.claimsservice.web.exception;

import feign.FeignException;
import feign.RetryableException;
import feign.codec.DecodeException;
import georisk.claimsservice.security.SecurityErrorHandlers;
import jakarta.servlet.http.HttpServletRequest;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.validation.FieldError;
import org.springframework.web.ErrorResponse;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

import java.util.ArrayList;
import java.util.List;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    // ---------- Erreurs de la communication synchrone (OpenFeign -> policy-service) ----------

    // La police demandée n'existe pas chez policy-service
    @ExceptionHandler(FeignException.NotFound.class)
    public ResponseEntity<ApiError> handleRemoteNotFound(FeignException.NotFound ex,
                                                         HttpServletRequest request) {
        return build(404, "Ressource introuvable dans policy-service (police inexistante)", request, null);
    }

    // Réponse JSON de policy-service impossible à convertir en DTO
    @ExceptionHandler(DecodeException.class)
    public ResponseEntity<ApiError> handleDecode(DecodeException ex, HttpServletRequest request) {
        log.error("Réponse illisible de policy-service", ex);
        return build(502, "Réponse illisible reçue de policy-service", request, null);
    }

    // Service arrêté, absent d'Eureka, délai dépassé (RetryableException) ou autre erreur distante
    @ExceptionHandler(FeignException.class)
    public ResponseEntity<ApiError> handleFeign(FeignException ex, HttpServletRequest request) {
        if (ex instanceof RetryableException || ex.status() == -1 || ex.status() >= 500) {
            return build(503, "policy-service est indisponible, réessayez plus tard", request, null);
        }
        log.error("Réponse inattendue de policy-service (statut {})", ex.status(), ex);
        return build(502, "Réponse inattendue de policy-service (statut " + ex.status() + ")", request, null);
    }

    // ---------- Erreurs locales ----------

    // @Valid : champ obligatoire manquant (policyId, incidentDate...) ou montant négatif
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleValidation(MethodArgumentNotValidException ex,
                                                     HttpServletRequest request) {
        List<ApiError.FieldIssue> issues = new ArrayList<>();
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            issues.add(new ApiError.FieldIssue(fe.getField(), fe.getDefaultMessage()));
        }
        return build(400, "Données invalides", request, issues);
    }

    // JSON mal formé, valeur d'énumération ou date incorrecte
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadable(HttpMessageNotReadableException ex,
                                                     HttpServletRequest request) {
        return build(400, "Corps de requête illisible : JSON mal formé, énumération ou date incorrecte",
                request, null);
    }

    // /api/claims/abc
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
                                                       HttpServletRequest request) {
        return build(400, "Le paramètre '" + ex.getName() + "' a une valeur invalide : '"
                + ex.getValue() + "'", request, null);
    }

    // Contraintes d'unicité de la base
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> handleIntegrity(DataIntegrityViolationException ex,
                                                    HttpServletRequest request) {
        return build(409, "Conflit : une valeur unique existe déjà", request, null);
    }

    // ------------------------------------------------------------------
    // Sécurité Keycloak
    // ------------------------------------------------------------------

    // @PreAuthorize refusé (rôle insuffisant) : sans ce handler, handleOther renverrait 500
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<ApiError> handleAccessDenied(AccessDeniedException ex, HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || auth instanceof AnonymousAuthenticationToken) {
            return build(401, SecurityErrorHandlers.UNAUTHORIZED_MESSAGE, request, null);
        }
        return build(403, SecurityErrorHandlers.FORBIDDEN_MESSAGE, request, null);
    }

    @ExceptionHandler(AuthenticationException.class)
    public ResponseEntity<ApiError> handleAuthentication(AuthenticationException ex, HttpServletRequest request) {
        return build(401, SecurityErrorHandlers.UNAUTHORIZED_MESSAGE, request, null);
    }

    // ResponseStatusException des services (400, 403, 404, 409, 503) et erreurs MVC standard
    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiError> handleOther(Exception ex, HttpServletRequest request) {
        if (ex instanceof ErrorResponse errorResponse) {
            int status = errorResponse.getStatusCode().value();
            String detail = errorResponse.getBody().getDetail();
            return build(status, detail != null ? detail : reason(status), request, null);
        }
        log.error("Erreur inattendue sur {}", request.getRequestURI(), ex);
        return build(500, "Erreur interne du serveur", request, null);
    }

    private ResponseEntity<ApiError> build(int status, String message, HttpServletRequest request,
                                           List<ApiError.FieldIssue> issues) {
        List<ApiError.FieldIssue> fieldErrors = (issues == null || issues.isEmpty()) ? null : issues;
        ApiError body = new ApiError(status, reason(status), message, request.getRequestURI(), fieldErrors);
        return ResponseEntity.status(status).body(body);
    }

    private String reason(int status) {
        HttpStatus resolved = HttpStatus.resolve(status);
        return resolved != null ? resolved.getReasonPhrase() : "Error";
    }
}