package georisk.claimsservice.messaging;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.core.TopicExchange;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Même échange et même convertisseur JSON que les autres services (déclaration idempotente).
 * claims-service déclare seulement SA file (hazard.alert.issued) et sa file d'erreurs.
 */
@Configuration
public class RabbitMQConfig {

    @Bean
    public TopicExchange georiskExchange(@Value("${claims.messaging.exchange}") String exchange) {
        return new TopicExchange(exchange, true, false);
    }

    // File d'erreurs : messages refusés après 3 essais
    @Bean
    public Queue hazardAlertDlq(@Value("${claims.messaging.hazard-alert-dlq}") String dlq) {
        return QueueBuilder.durable(dlq).build();
    }

    // File principale : un message rejeté part vers la DLQ (échange par défaut "")
    @Bean
    public Queue hazardAlertQueue(@Value("${claims.messaging.hazard-alert-queue}") String queue,
                                  @Value("${claims.messaging.hazard-alert-dlq}") String dlq) {
        return QueueBuilder.durable(queue)
                .deadLetterExchange("")
                .deadLetterRoutingKey(dlq)
                .build();
    }

    @Bean
    public Binding hazardAlertBinding(@Qualifier("hazardAlertQueue") Queue hazardAlertQueue,
                                      TopicExchange georiskExchange,
                                      @Value("${claims.messaging.hazard-alert-routing-key}") String routingKey) {
        return BindingBuilder.bind(hazardAlertQueue).to(georiskExchange).with(routingKey);
    }

    // Messages en JSON (appliqué au RabbitTemplate et aux @RabbitListener)
    @Bean
    public MessageConverter messageConverter() {
        return new JacksonJsonMessageConverter();
    }
}