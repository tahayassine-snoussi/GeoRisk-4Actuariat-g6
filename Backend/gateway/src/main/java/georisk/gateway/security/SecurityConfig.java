package georisk.gateway.security;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;

/**
 * Atelier 2 : la gateway authentifie chaque requête (JWT Keycloak, realm georisk) avant de la router.
 * Les rôles et la propriété des données restent vérifiés par chaque microservice.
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
                        // (b) santé de la gateway
                        .requestMatchers("/actuator/health/**").permitAll()
                        // (c) Swagger de la gateway et documents des services (agrégation)
                        .requestMatchers("/swagger-ui/**", "/swagger-ui.html", "/v3/api-docs/**",
                                "/*/v3/api-docs", "/risk/openapi.json").permitAll()
                        // (d) inscription : la seule route métier publique
                        .requestMatchers(HttpMethod.POST, "/api/proprietaires/register").permitAll()
                        // (e) les routes internes ne sont jamais exposées par la gateway
                        .requestMatchers("/internal/**").denyAll()
                        // (f) tout le reste : jeton valide obligatoire
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth.jwt(Customizer.withDefaults()));
        return http.build();
    }
}