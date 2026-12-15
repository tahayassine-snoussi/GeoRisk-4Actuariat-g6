package georisk.propertyservice.config;

import org.springframework.amqp.core.*;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class RabbitMQConfig {

    public static final String EXCHANGE = "georisk.events";
    public static final String POLICY_ISSUED_KEY = "policy.issued";
    public static final String POLICY_ISSUED_QUEUE = "property.policy.issued";
    public static final String POLICY_ISSUED_DLQ = "property.policy.issued.dlq";

    @Bean
    public TopicExchange georiskExchange() {
        return new TopicExchange(EXCHANGE, true, false);
    }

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

    // Messages en JSON (Spring Boot l'applique automatiquement au listener)
    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}