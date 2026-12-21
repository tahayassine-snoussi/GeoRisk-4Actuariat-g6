package tn.esprit.policyservice.client;

import org.springframework.cloud.client.loadbalancer.LoadBalanced;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** RestClient vers property-service, résolu par Eureka (http://property-service). */
@Configuration
public class PropertyClientConfig {

    // Builder par défaut, SANS load balancer : le client Eureka l'utilise pour joindre http://localhost:8761.
    // Sans lui, Eureka prendrait le builder @LoadBalanced et chercherait un service nommé "localhost".
    @Bean
    @Primary
    public RestClient.Builder restClientBuilder() {
        return RestClient.builder();
    }

    @Bean
    @LoadBalanced
    public RestClient.Builder loadBalancedRestClientBuilder() {
        // Timeouts courts : connexion 2 s, lecture 3 s
        SimpleClientHttpRequestFactory factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(2000);
        factory.setReadTimeout(3000);
        return RestClient.builder().requestFactory(factory);
    }
}
