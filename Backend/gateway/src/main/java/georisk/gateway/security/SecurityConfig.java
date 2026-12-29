package georisk.gateway.security;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Atelier 2 : la gateway authentifie chaque requête (JWT Keycloak, realm georisk) avant de la router.
 * Les rôles et la propriété des données restent vérifiés par chaque microservice.
 * Exception : MS5 (FastAPI) ne contrôle pas les rôles, donc ses routes d'administration
 * (simulation de pluie, alertes, écriture des zones) sont réservées ADMIN ici.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    SecurityFilterChain gatewayChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // (a) forward:/fallback/... (disjoncteur) et /error : la requête d'origine est déjà contrôlée
                        .dispatcherTypeMatchers(DispatcherType.FORWARD, DispatcherType.ERROR).permitAll()
                        // (b) santé de la gateway et métriques lues par Prometheus (sans jeton)
                        .requestMatchers("/actuator/health/**", "/actuator/prometheus").permitAll()
                        // (c) Swagger de la gateway et documents des services (agrégation)
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**",
                                "/*/v3/api-docs", "/risk/openapi.json").permitAll()
                        // (d) inscription : la seule route métier publique
                        .requestMatchers(HttpMethod.POST, "/api/proprietaires/register").permitAll()
                        // (e') simulation de pluie : MS5 ne vérifie pas les rôles, la gateway la réserve aux ADMIN
                        .requestMatchers(HttpMethod.POST, "/api/weather-simulations").hasRole("ADMIN")
                        // (e'') alertes et écriture des zones de MS5 : même raison (la lecture des zones reste ouverte à tous)
                        .requestMatchers("/api/alerts/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/zones/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.PUT, "/api/zones/**").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.DELETE, "/api/zones/**").hasRole("ADMIN")
                        // (e) les routes internes ne sont jamais exposées par la gateway
                        .requestMatchers("/internal/**").denyAll()
                        // (f) tout le reste : jeton valide obligatoire
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(keycloakRoles())));
        return http.build();
    }

    /** Lit les rôles Keycloak (realm_access.roles) et en fait des droits ROLE_ADMIN / ROLE_CLIENT. */
    private JwtAuthenticationConverter keycloakRoles() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Map<String, Object> realmAccess = jwt.getClaimAsMap("realm_access");
            Collection<?> roles = realmAccess == null ? List.of()
                    : (Collection<?>) realmAccess.getOrDefault("roles", List.of());
            return roles.stream()
                    .map(r -> (GrantedAuthority) new SimpleGrantedAuthority("ROLE_" + r))
                    .toList();
        });
        return converter;
    }
}