package tn.esprit.policyservice.messaging;

import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Même échange et même convertisseur que property-service (consommateur de policy.issued).
 * La déclaration est idempotente : RabbitMQ accepte la même déclaration des deux côtés.
 * La file et le binding appartiennent aux consommateurs : policy-service ne les déclare pas.
 */
@Configuration
public class RabbitMQConfig {

    @Bean
    public TopicExchange georiskExchange(@Value("${policy.messaging.exchange}") String exchange) {
        return new TopicExchange(exchange, true, false);
    }

    // Messages en JSON (Spring Boot l'applique automatiquement au RabbitTemplate)
    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
