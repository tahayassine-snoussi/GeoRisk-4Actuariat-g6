package tn.esprit.georisk.pricingservice.config;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Déclare la file de MS3 et la branche sur l'exchange commun de l'équipe. */
@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE = "georisk.events";              // même nom que MS1
    public static final String POLICY_ISSUED_KEY = "policy.issued";
    public static final String POLICY_ISSUED_QUEUE = "pricing.policy.issued";
    public static final String POLICY_ISSUED_DLQ = "pricing.policy.issued.dlq";
    public static final String QUOTE_EXPIRED_KEY = "quote.expired";            // MS3 publie
    public static final String PROPRIETE_DELETED_KEY = "propriete.deleted";    // MS1 publie, MS3 écoute
    public static final String PROPRIETE_DELETED_QUEUE = "pricing.propriete.deleted";
    public static final String PROPRIETE_DELETED_DLQ = "pricing.propriete.deleted.dlq";
    public static final String ZONE_UPDATED_KEY = "risk.zone.updated";          // MS5 publie, MS3 écoute
    public static final String ZONE_UPDATED_QUEUE = "pricing.risk.zone.updated";
    public static final String ZONE_UPDATED_DLQ = "pricing.risk.zone.updated.dlq";
    @Bean
    public TopicExchange georiskExchange() {
        return new TopicExchange(EXCHANGE, true, false);   // durable, pas d'auto-suppression
    }

    @Bean
    public Queue policyIssuedQueue() {
        return QueueBuilder.durable(POLICY_ISSUED_QUEUE)
                .withArgument("x-dead-letter-exchange", "")
                .withArgument("x-dead-letter-routing-key", POLICY_ISSUED_DLQ)
                .build();
    }

    @Bean
    public Queue policyIssuedDlq() {
        return QueueBuilder.durable(POLICY_ISSUED_DLQ).build();
    }

    @Bean
    public Binding policyIssuedBinding() {
        return BindingBuilder.bind(policyIssuedQueue()).to(georiskExchange()).with(POLICY_ISSUED_KEY);
    }
    @Bean
    public Queue proprieteDeletedQueue() {
        return QueueBuilder.durable(PROPRIETE_DELETED_QUEUE)
                .withArgument("x-dead-letter-exchange", "")
                .withArgument("x-dead-letter-routing-key", PROPRIETE_DELETED_DLQ)
                .build();
    }

    @Bean
    public Queue proprieteDeletedDlq() {
        return QueueBuilder.durable(PROPRIETE_DELETED_DLQ).build();
    }

    @Bean
    public Binding proprieteDeletedBinding() {
        return BindingBuilder.bind(proprieteDeletedQueue()).to(georiskExchange()).with(PROPRIETE_DELETED_KEY);
    }

    @Bean
    public Queue zoneUpdatedQueue() {
        return QueueBuilder.durable(ZONE_UPDATED_QUEUE)
                .withArgument("x-dead-letter-exchange", "")
                .withArgument("x-dead-letter-routing-key", ZONE_UPDATED_DLQ)
                .build();
    }

    @Bean
    public Queue zoneUpdatedDlq() {
        return QueueBuilder.durable(ZONE_UPDATED_DLQ).build();
    }

    @Bean
    public Binding zoneUpdatedBinding() {
        return BindingBuilder.bind(zoneUpdatedQueue()).to(georiskExchange()).with(ZONE_UPDATED_KEY);
    }

    /** Messages en JSON. */
    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}