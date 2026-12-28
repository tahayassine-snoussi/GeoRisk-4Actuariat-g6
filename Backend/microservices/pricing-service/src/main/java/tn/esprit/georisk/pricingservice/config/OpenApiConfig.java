package tn.esprit.georisk.pricingservice.config;

import io.swagger.v3.oas.annotations.OpenAPIDefinition;
import io.swagger.v3.oas.annotations.enums.SecuritySchemeType;
import io.swagger.v3.oas.annotations.info.Info;
import io.swagger.v3.oas.annotations.security.OAuthFlow;
import io.swagger.v3.oas.annotations.security.OAuthFlows;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.security.SecurityScheme;
import io.swagger.v3.oas.annotations.servers.Server;
import org.springframework.context.annotation.Configuration;

/** Swagger se connecte à Keycloak (realm georisk) et envoie le token à chaque requête. */
@Configuration
@OpenAPIDefinition(
        info = @Info(title = "pricing-service (MS3)", version = "1.0",
                description = "Devis d'assurance inondation et cache des scores de zone"),
        servers = @Server(url = "/"), // Swagger ouvert par la gateway : les appels passent par la gateway
        security = @SecurityRequirement(name = "keycloak"))       // toutes les routes utilisent ce schéma
@SecurityScheme(
        name = "keycloak",
        type = SecuritySchemeType.OAUTH2,
        flows = @OAuthFlows(password = @OAuthFlow(
                tokenUrl = "http://localhost:8080/realms/georisk/protocol/openid-connect/token")))
public class OpenApiConfig {
}