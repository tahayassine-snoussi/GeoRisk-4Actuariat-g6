package georisk.claimsservice.security;

import jakarta.servlet.DispatcherType;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Map;

/**
 * Serveur de ressources JWT (Keycloak, realm georisk), calqué sur property-service et policy-service.
 * Les rôles du jeton (realm_access.roles) deviennent des autorités ROLE_CLIENT / ROLE_ADMIN.
 * SecurityConfig répond à « qui est connecté ? » (401) ; @PreAuthorize dans les contrôleurs
 * répond à « a-t-il le droit ? » (403).
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity // atelier 1 : active @PreAuthorize sur les méthodes des contrôleurs
public class SecurityConfig {

    private final SecurityErrorHandlers errorHandlers;

    public SecurityConfig(SecurityErrorHandlers errorHandlers) {
        this.errorHandlers = errorHandlers;
    }

    @Bean
    SecurityFilterChain apiChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())                       // API sans cookie de session
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        // (a) renvoi interne vers /error : garder le vrai code (404, 409...) au lieu d'un 401
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        // (b) santé, infos et Swagger publics
                        .requestMatchers("/actuator/health/**", "/actuator/prometheus", "/actuator/info",
                                "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        // (c) appels inter-services (Feign sans jeton), jamais routés par la gateway.
                        //     claims-service n'en expose pas encore : règle prête pour la suite.
                        .requestMatchers("/internal/**").permitAll()
                        // (d) le reste : jeton obligatoire ; les rôles sont vérifiés par @PreAuthorize
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter()))
                        .authenticationEntryPoint(errorHandlers)
                        .accessDeniedHandler(errorHandlers))
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint(errorHandlers)
                        .accessDeniedHandler(errorHandlers));
        return http.build();
    }

    /** realm_access.roles = ["CLIENT", "ADMIN"] -> ROLE_CLIENT, ROLE_ADMIN */
    private JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(jwt -> {
            Collection<GrantedAuthority> authorities = new ArrayList<>();
            Object realmAccess = jwt.getClaim("realm_access");
            if (realmAccess instanceof Map<?, ?> map && map.get("roles") instanceof Collection<?> roles) {
                for (Object role : roles) {
                    authorities.add(new SimpleGrantedAuthority("ROLE_" + role));
                }
            }
            return authorities;
        });
        return converter;
    }
}