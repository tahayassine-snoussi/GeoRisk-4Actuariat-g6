package georisk.propertyservice.security;

import java.util.ArrayList;
import java.util.Collection;
import java.util.Map;
import java.util.Set;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.security.authorization.AuthorizationDecision;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
@EnableWebSecurity
public class SecurityConfig {

    private static final Set<String> LOCAL_ADDRESSES =
            Set.of("127.0.0.1", "0:0:0:0:0:0:0:1", "::1");

    /**
     * Chain 1: H2 console only. Open without a token, but ONLY from this machine.
     * (DEV ONLY: remove this bean before deploying.)
     */
    @Bean
    @Order(1)
    SecurityFilterChain h2ConsoleChain(HttpSecurity http) throws Exception {
        http
                .securityMatcher("/h2-console/**")
                .csrf(csrf -> csrf.disable())
                .headers(h -> h.frameOptions(f -> f.sameOrigin())) // the console uses frames
                .authorizeHttpRequests(auth -> auth
                        .anyRequest().access((authentication, context) ->
                                new AuthorizationDecision(
                                        LOCAL_ADDRESSES.contains(context.getRequest().getRemoteAddr()))));
        return http.build();
    }

    /** Chain 2: everything else needs a valid Keycloak JWT, except sign-up. */
    @Bean
    @Order(2)
    SecurityFilterChain apiChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/proprietaires/register").permitAll()
                        .requestMatchers("/actuator/health/**", "/actuator/prometheus", "/actuator/info",
                                "/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                        // Opérations globales sur les propriétaires : admin uniquement
                        .requestMatchers(HttpMethod.GET, "/api/proprietaires").hasRole("ADMIN")
                        .requestMatchers(HttpMethod.POST, "/api/proprietaires").hasRole("ADMIN")
                        // Chaque utilisateur peut supprimer SON compte (doit rester AVANT la règle admin)
                        .requestMatchers(HttpMethod.DELETE, "/api/proprietaires/me").authenticated()
                        .requestMatchers(HttpMethod.DELETE, "/api/proprietaires/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())));
        return http.build();
    }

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