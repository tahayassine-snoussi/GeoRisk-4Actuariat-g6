package tn.esprit.policyservice.messaging;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Même échange et même convertisseur que property-service (consommateur de policy.issued).
 * La déclaration est idempotente : RabbitMQ accepte la même déclaration des deux côtés.
 * Chaque consommateur déclare sa file : policy-service déclare seulement celle de hazard.alert.issued.
 */
@Configuration
public class RabbitMQConfig {

    @Bean
    public TopicExchange georiskExchange(@Value("${policy.messaging.exchange}") String exchange) {
        return new TopicExchange(exchange, true, false);
    }

    // File durable de policy-service pour les alertes de MS5
    @Bean
    public Queue hazardAlertQueue(@Value("${policy.messaging.hazard-alert-queue}") String queue) {
        return new Queue(queue, true);
    }

    @Bean
    public Binding hazardAlertBinding(Queue hazardAlertQueue, TopicExchange georiskExchange,
                                      @Value("${policy.messaging.hazard-alert-routing-key}") String routingKey) {
        return BindingBuilder.bind(hazardAlertQueue).to(georiskExchange).with(routingKey);
    }

    // Messages en JSON (Spring Boot l'applique au RabbitTemplate et aux @RabbitListener)
    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}
