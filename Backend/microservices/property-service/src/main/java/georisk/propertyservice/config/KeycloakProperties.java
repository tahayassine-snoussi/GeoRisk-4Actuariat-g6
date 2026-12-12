package georisk.propertyservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "keycloak")
public record KeycloakProperties(
        String serverUrl,
        String realm,
        String adminRealm,
        String adminClientId,
        String adminClientSecret) {

    public KeycloakProperties {
        if (adminRealm == null || adminRealm.isBlank()) {
            adminRealm = "master";
        }
    }
}