package tn.esprit.georisk.pricingservice.listener;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.georisk.pricingservice.config.RabbitMQConfig;
import tn.esprit.georisk.pricingservice.messaging.ProprieteDeletedEvent;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;

/** Écoute propriete.deleted : les devis VALID du logement supprimé passent à EXPIRED. */
@Slf4j
@Component
@RequiredArgsConstructor
public class ProprieteDeletedListener {

    private final IQuoteService quoteService;

    @RabbitListener(queues = RabbitMQConfig.PROPRIETE_DELETED_QUEUE)
    public void onProprieteDeleted(ProprieteDeletedEvent evt) {
        if (evt.proprieteId() == null) {
            throw new AmqpRejectAndDontRequeueException("proprieteId manquant");   // -> DLQ
        }
        int n = quoteService.expireForPropriete(evt.proprieteId());
        log.info("propriete.deleted reçu : propriete={}, {} devis passé(s) à EXPIRED", evt.proprieteId(), n);
    }
}