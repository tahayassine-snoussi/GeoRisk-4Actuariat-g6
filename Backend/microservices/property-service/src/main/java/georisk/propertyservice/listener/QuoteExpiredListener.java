package georisk.propertyservice.listener;

import georisk.propertyservice.config.RabbitMQConfig;
import georisk.propertyservice.messaging.QuoteExpiredEvent;
import georisk.propertyservice.service.interfaces.IProprieteService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class QuoteExpiredListener {

    private final IProprieteService proprieteService;

    @RabbitListener(queues = RabbitMQConfig.QUOTE_EXPIRED_QUEUE)
    public void onQuoteExpired(QuoteExpiredEvent evt) {
        log.info("quote.expired reçu : quote={}, propriete={}", evt.quoteId(), evt.proprieteId());

        if (evt.proprieteId() == null) {
            throw new AmqpRejectAndDontRequeueException("proprieteId manquant");  // -> DLQ direct
        }
        proprieteService.remettreEnregistree(evt.proprieteId(), evt.quoteId());
        // retour normal => ack automatique
    }
}