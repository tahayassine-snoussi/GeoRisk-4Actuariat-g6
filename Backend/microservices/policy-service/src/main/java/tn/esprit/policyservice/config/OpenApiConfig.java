package tn.esprit.policyservice.config;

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
 * Swagger de policy-service : bouton Authorize relié à Keycloak (realm georisk).
 * On se connecte avec un compte du realm (client georisk-web) et Swagger envoie
 * le jeton (Authorization: Bearer ...) à chaque requête.
 */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "policy-service (MS2)", version = "1.0",
                description = "Contrats d'assurance habitation, garanties et alertes sur les contrats"),
        servers = @Server(url = "/"), // Swagger ouvert par la gateway : les appels passent par la gateway
        security = @SecurityRequirement(name = "keycloak"))
@SecurityScheme(
        name = "keycloak",
        type = SecuritySchemeType.OAUTH2,
        flows = @OAuthFlows(password = @OAuthFlow(
                tokenUrl = "http://localhost:8080/realms/georisk/protocol/openid-connect/token")))
public class OpenApiConfig {
}
