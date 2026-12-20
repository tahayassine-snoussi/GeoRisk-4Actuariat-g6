package tn.esprit.policyservice.web.exception;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.ConstraintViolationException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSourceResolvable;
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
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import tn.esprit.policyservice.security.SecurityErrorHandlers;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

@Slf4j
@RestControllerAdvice
public class GlobalExceptionHandler {

    // Corps JSON invalide (POST /proposals : seul @Valid @RequestBody)
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<ApiError> handleBodyValidation(MethodArgumentNotValidException ex,
                                                         HttpServletRequest request) {
        List<ApiError.FieldIssue> issues = new ArrayList<>();
        for (FieldError fe : ex.getBindingResult().getFieldErrors()) {
            issues.add(new ApiError.FieldIssue(fe.getField(), fe.getDefaultMessage()));
        }
        return build(400, "Données invalides", request, issues);
    }

    // Validation des paramètres (@Positive sur l'id, @NotBlank sur zoneId) et du corps du PATCH
    @ExceptionHandler(HandlerMethodValidationException.class)
    public ResponseEntity<ApiError> handleMethodValidation(HandlerMethodValidationException ex,
                                                           HttpServletRequest request) {
        List<ApiError.FieldIssue> issues = new ArrayList<>();
        for (MessageSourceResolvable error : ex.getAllErrors()) {
            if (error instanceof FieldError fe) {
                issues.add(new ApiError.FieldIssue(fe.getField(), fe.getDefaultMessage()));
            } else {
                issues.add(new ApiError.FieldIssue("parametre", error.getDefaultMessage()));
            }
        }
        return build(400, "Données invalides", request, issues);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    public ResponseEntity<ApiError> handleConstraint(ConstraintViolationException ex,
                                                     HttpServletRequest request) {
        List<ApiError.FieldIssue> issues = new ArrayList<>();
        for (ConstraintViolation<?> v : ex.getConstraintViolations()) {
            issues.add(new ApiError.FieldIssue(v.getPropertyPath().toString(), v.getMessage()));
        }
        return build(400, "Données invalides", request, issues);
    }

    // JSON mal formé, enum ou date incorrecte (ex. "hazard": "FIRE")
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<ApiError> handleUnreadable(HttpMessageNotReadableException ex,
                                                     HttpServletRequest request) {
        return build(400, "Corps de requête illisible : JSON mal formé, valeur d'énumération ou date incorrecte",
                request, null);
    }

    // /api/policies/abc ou ?status=FOO
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<ApiError> handleTypeMismatch(MethodArgumentTypeMismatchException ex,
                                                       HttpServletRequest request) {
        String detail = "Le paramètre '" + ex.getName() + "' a une valeur invalide : '" + ex.getValue() + "'";
        Class<?> type = ex.getRequiredType();
        if (type != null && type.isEnum()) {
            detail += ". Valeurs acceptées : " + Arrays.toString(type.getEnumConstants());
        }
        return build(400, detail, request, null);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<ApiError> handleMissingParam(MissingServletRequestParameterException ex,
                                                       HttpServletRequest request) {
        return build(400, "Le paramètre '" + ex.getParameterName() + "' est obligatoire", request, null);
    }

    // Contraintes d'unicité (policyNumber, quoteId)
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<ApiError> handleIntegrity(DataIntegrityViolationException ex,
                                                    HttpServletRequest request) {
        return build(409, "Conflit : une valeur unique (policyNumber, quoteId) existe déjà", request, null);
    }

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

    // ResponseStatusException (404, 409 du service) et erreurs MVC standard (404 URL inconnue, 405, 415)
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