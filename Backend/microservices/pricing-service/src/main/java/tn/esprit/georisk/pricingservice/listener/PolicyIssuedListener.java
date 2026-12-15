package tn.esprit.georisk.pricingservice.listener;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.georisk.pricingservice.config.RabbitMQConfig;
import tn.esprit.georisk.pricingservice.messaging.PolicyIssuedEvent;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;

/** Écoute policy.issued : le devis à l'origine du contrat passe à ACCEPTED. */
@Slf4j
@Component
@RequiredArgsConstructor
public class PolicyIssuedListener {

    private final IQuoteService quoteService;

    @RabbitListener(queues = RabbitMQConfig.POLICY_ISSUED_QUEUE)
    public void onPolicyIssued(PolicyIssuedEvent evt) {
        log.info("policy.issued reçu : policy={}, devis={}", evt.policyId(), evt.quoteId());

        if (evt.quoteId() == null) {
            throw new AmqpRejectAndDontRequeueException("quoteId manquant");    // -> DLQ directement
        }
        try {
            quoteService.markAccepted(evt.quoteId());
        } catch (ResponseStatusException e) {   // devis introuvable ou expiré : inutile de réessayer
            throw new AmqpRejectAndDontRequeueException(e.getReason(), e);
        }
        // retour normal => message acquitté (ack) automatiquement
    }
}