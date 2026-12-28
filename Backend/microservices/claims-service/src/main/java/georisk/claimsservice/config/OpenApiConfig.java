package georisk.claimsservice.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.OAuthFlow;
import io.swagger.v3.oas.annotations.security.OAuthFlows;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.servers.Server;
import org.springframework.context.annotation.Configuration;

/**
 * Swagger de claims-service : bouton Authorize relié à Keycloak (realm georisk).
 * On se connecte avec un compte du realm (client georisk-web) et Swagger envoie
 * le jeton (Authorization: Bearer ...) à chaque requête.
 */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "claims-service (MS4)", version = "1.0",
                description = "Sinistres, expertises et indemnisation"),
        servers = @Server(url = "/"), // Swagger ouvert par la gateway : les appels passent par la gateway
        security = @SecurityRequirement(name = "keycloak"))
@SecurityScheme(
        name = "keycloak",
        type = SecuritySchemeType.OAUTH2,
        flows = @OAuthFlows(password = @OAuthFlow(
                tokenUrl = "http://localhost:8080/realms/georisk/protocol/openid-connect/token")))
public class OpenApiConfig {
}