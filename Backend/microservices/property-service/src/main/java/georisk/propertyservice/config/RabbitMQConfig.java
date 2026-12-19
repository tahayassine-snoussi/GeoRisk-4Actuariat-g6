package georisk.propertyservice.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE = "georisk.events";

    // policy.issued (MS4 -> MS1)
    public static final String POLICY_ISSUED_KEY = "policy.issued";
    public static final String POLICY_ISSUED_QUEUE = "property.policy.issued";
    public static final String POLICY_ISSUED_DLQ = "property.policy.issued.dlq";

    // quote.expired (MS3 -> MS1)
    public static final String QUOTE_EXPIRED_KEY = "quote.expired";
    public static final String QUOTE_EXPIRED_QUEUE = "property.quote.expired";
    public static final String QUOTE_EXPIRED_DLQ = "property.quote.expired.dlq";

    // propriete.deleted (MS1 -> MS3) : publié ici, la file est déclarée côté MS3
    public static final String PROPRIETE_DELETED_KEY = "propriete.deleted";

    @Bean
    public TopicExchange georiskExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

    // ---------- policy.issued ----------
    @Bean
    public Queue policyIssuedQueue() {
        return QueueBuilder.durable(POLICY_ISSUED_QUEUE)
                .withArgument("x-dead-letter-exchange", "")            // exchange par défaut
                .withArgument("x-dead-letter-routing-key", POLICY_ISSUED_DLQ)
                .build();
    }

    @Bean
    public Queue policyIssuedDlq() {
        return QueueBuilder.durable(POLICY_ISSUED_DLQ).build();
    }

    @Bean
    public Binding policyIssuedBinding() {
        return BindingBuilder.bind(policyIssuedQueue())
                .to(georiskExchange())
                .with(POLICY_ISSUED_KEY);
    }

    // ---------- quote.expired ----------
    @Bean
    public Queue quoteExpiredQueue() {
        return QueueBuilder.durable(QUOTE_EXPIRED_QUEUE)
                .withArgument("x-dead-letter-exchange", "")
                .withArgument("x-dead-letter-routing-key", QUOTE_EXPIRED_DLQ)
                .build();
    }

    @Bean
    public Queue quoteExpiredDlq() {
        return QueueBuilder.durable(QUOTE_EXPIRED_DLQ).build();
    }

    @Bean
    public Binding quoteExpiredBinding() {
        return BindingBuilder.bind(quoteExpiredQueue())
                .to(georiskExchange())
                .with(QUOTE_EXPIRED_KEY);
    }

    // Messages en JSON (Spring Boot l'applique automatiquement au listener)
    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}