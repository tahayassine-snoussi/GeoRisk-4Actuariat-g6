package tn.esprit.georisk.pricingservice.security;

import jakarta.servlet.DispatcherType;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.authorization.AuthorizationDecision;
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
import java.util.Set;

/**
 * MS3 = serveur de ressources : il vérifie le jeton Keycloak (realm georisk) envoyé par le front
 * à travers la gateway. Il ne demande jamais de jeton lui-même.
 * Les rôles du jeton (realm_access.roles) deviennent ROLE_CLIENT / ROLE_ADMIN.
 */
@Configuration
@EnableWebSecurity
@EnableMethodSecurity   // atelier 1 : les rôles sont vérifiés sur les méthodes avec @PreAuthorize
@RequiredArgsConstructor
public class SecurityConfig {

    private static final Set<String> LOCAL_ADDRESSES = Set.of("127.0.0.1", "0:0:0:0:0:0:0:1", "::1");

    private final SecurityErrorHandlers errorHandlers;

    @Bean
    SecurityFilterChain apiChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                // Console H2 (développement) : affichée dans des frames
                .headers(h -> h.frameOptions(f -> f.sameOrigin()))
                .authorizeHttpRequests(auth -> auth
                        // Renvoi interne vers /error : garder le vrai code (404, 409, 503...) au lieu d'un 401
                        .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                        .requestMatchers("/actuator/health/**", "/actuator/prometheus", "/v3/api-docs/**",
                                "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        // Rechargement de la configuration (tarifs) sans redémarrer : ADMIN seulement
                        .requestMatchers("/actuator/refresh").hasRole("ADMIN")
                        // S2 (MS1 -> MS3) et S5 (MS2 -> MS3) : Feign sans jeton, jamais routés par la gateway
                        .requestMatchers("/internal/**").permitAll()
                        // Console H2 : développement uniquement, et seulement depuis cette machine
                        .requestMatchers("/h2-console/**").access((authentication, context) ->
                                new AuthorizationDecision(
                                        LOCAL_ADDRESSES.contains(context.getRequest().getRemoteAddr())))
                        // Le reste : jeton obligatoire. Les rôles (CLIENT / ADMIN) sont vérifiés par @PreAuthorize
                        // dans les contrôleurs ; le filtrage "ses devis" est fait dans le service.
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