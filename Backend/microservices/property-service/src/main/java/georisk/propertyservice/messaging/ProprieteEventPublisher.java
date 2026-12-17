package georisk.propertyservice.messaging;

import georisk.propertyservice.config.RabbitMQConfig;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpException;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class ProprieteEventPublisher {

    private final RabbitTemplate rabbitTemplate;

    /** Publie propriete.deleted. Si RabbitMQ est arrêté, on journalise : la suppression reste valide. */
    public void publierSupprimee(Long proprieteId) {
        try {
            rabbitTemplate.convertAndSend(
                    RabbitMQConfig.EXCHANGE,
                    RabbitMQConfig.PROPRIETE_DELETED_KEY,
                    new ProprieteDeletedEvent(proprieteId));
            log.info("propriete.deleted publié : propriete={}", proprieteId);
        } catch (AmqpException e) {
            log.warn("propriete.deleted NON publié pour la propriété {} ({}). Les devis VALID expireront à leur échéance.",
                    proprieteId, e.getMessage());
        }
    }
}