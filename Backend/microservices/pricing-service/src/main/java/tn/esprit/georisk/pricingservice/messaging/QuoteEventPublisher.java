package tn.esprit.georisk.pricingservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;
import tn.esprit.georisk.pricingservice.config.RabbitMQConfig;

/** Publie les événements de MS3 sur l'exchange commun georisk.events. */
@Slf4j
@Component
@RequiredArgsConstructor
public class QuoteEventPublisher {

    private final RabbitTemplate rabbitTemplate;   // utilise le convertisseur JSON de RabbitMQConfig

    public void quoteExpired(Long quoteId, Long proprieteId) {
        rabbitTemplate.convertAndSend(RabbitMQConfig.EXCHANGE, RabbitMQConfig.QUOTE_EXPIRED_KEY,
                new QuoteExpiredEvent(quoteId, proprieteId));
        log.info("quote.expired publié : devis={}, propriete={}", quoteId, proprieteId);
    }
}