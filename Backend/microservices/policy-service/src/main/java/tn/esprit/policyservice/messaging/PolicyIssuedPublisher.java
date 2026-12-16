package tn.esprit.policyservice.messaging;

import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Publie policy.issued sur RabbitMQ APRÈS le commit de la transaction qui a émis la police :
 * une transaction annulée ne publie rien.
 * Publication « au mieux » : en cas d'échec (RabbitMQ arrêté…), on journalise sans faire échouer
 * l'appel HTTP. Limite connue : pas d'outbox, l'événement est alors perdu.
 */
@Slf4j
@Component
public class PolicyIssuedPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final String exchange;
    private final String routingKey;

    public PolicyIssuedPublisher(RabbitTemplate rabbitTemplate,
                                 @Value("${policy.messaging.exchange}") String exchange,
                                 @Value("${policy.messaging.routing-key}") String routingKey) {
        this.rabbitTemplate = rabbitTemplate;
        this.exchange = exchange;
        this.routingKey = routingKey;
    }

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onPolicyIssued(PolicyIssuedEvent event) {
        try {
            rabbitTemplate.convertAndSend(exchange, routingKey, event);
            log.info("{} publié : eventId={}, policy={}, propriete={}, quote={}", routingKey,
                    event.eventId(), event.policyId(), event.proprieteId(), event.quoteId());
        } catch (Exception e) {
            log.error("Échec de publication de {} pour la police {} (eventId={}) : {}", routingKey,
                    event.policyId(), event.eventId(), e.getMessage(), e);
        }
    }
}
