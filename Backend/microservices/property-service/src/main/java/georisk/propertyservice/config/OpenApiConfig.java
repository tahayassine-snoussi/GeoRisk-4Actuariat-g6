package georisk.propertyservice.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.OAuthFlow;
import io.swagger.v3.oas.annotations.security.OAuthFlows;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import org.springframework.context.annotation.Configuration;
import io.swagger.v3.oas.annotations.servers.Server;

/**
 * Swagger de property-service : bouton Authorize relié à Keycloak (realm georisk), comme les autres services.
 * On se connecte avec un compte du realm (client georisk-web) et Swagger envoie le jeton à chaque requête.
 */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "Property Service", version = "1.0.0"),
        servers = @Server(url = "/"),
        security = @SecurityRequirement(name = "keycloak"))
@SecurityScheme(
        name = "keycloak",
        type = SecuritySchemeType.OAUTH2,
        flows = @OAuthFlows(password = @OAuthFlow(
                tokenUrl = "http://localhost:8080/realms/georisk/protocol/openid-connect/token")))
public class OpenApiConfig {
}