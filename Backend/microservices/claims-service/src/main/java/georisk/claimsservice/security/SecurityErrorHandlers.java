package georisk.claimsservice.security;

import georisk.claimsservice.web.exception.ApiError;
import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Erreurs levées par la chaîne de sécurité (avant les contrôleurs) : 401 sans jeton ou jeton invalide,
 * 403 rôle insuffisant. Même corps JSON ApiError que GlobalExceptionHandler (comme policy-service).
 */
@Component
public class SecurityErrorHandlers implements AuthenticationEntryPoint, AccessDeniedHandler {

    public static final String UNAUTHORIZED_MESSAGE =
            "Authentification requise : jeton absent, invalide ou expiré";
    public static final String FORBIDDEN_MESSAGE = "Accès refusé : rôle insuffisant pour cette opération";

    private final JsonMapper jsonMapper;

    public SecurityErrorHandlers(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    @Override // 401 : pas de jeton, jeton invalide ou expiré
    public void commence(HttpServletRequest request, HttpServletResponse response,
                         AuthenticationException authException) throws IOException {
        response.setHeader("WWW-Authenticate", "Bearer");
        write(response, HttpStatus.UNAUTHORIZED, UNAUTHORIZED_MESSAGE, request);
    }

    @Override // 403 : jeton valide mais rôle insuffisant
    public void handle(HttpServletRequest request, HttpServletResponse response,
                       AccessDeniedException accessDeniedException) throws IOException {
        write(response, HttpStatus.FORBIDDEN, FORBIDDEN_MESSAGE, request);
    }

    private void write(HttpServletResponse response, HttpStatus status, String message,
                       HttpServletRequest request) throws IOException {
        // Après un renvoi vers /error (ex. Keycloak injoignable), on garde l'URL d'origine
        Object original = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);
        String path = original != null ? original.toString() : request.getRequestURI();
        ApiError body = new ApiError(status.value(), status.getReasonPhrase(), message, path, null);
        response.setStatus(status.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        jsonMapper.writeValue(response.getOutputStream(), body);
    }
}