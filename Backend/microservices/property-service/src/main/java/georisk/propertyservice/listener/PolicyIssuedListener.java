package georisk.propertyservice.listener;

import georisk.propertyservice.config.RabbitMQConfig;
import georisk.propertyservice.messaging.PolicyIssuedEvent;
import georisk.propertyservice.service.interfaces.IProprieteService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

@Slf4j
@Component
@RequiredArgsConstructor
public class PolicyIssuedListener {

    private final IProprieteService proprieteService;

    @RabbitListener(queues = RabbitMQConfig.POLICY_ISSUED_QUEUE)
    public void onPolicyIssued(PolicyIssuedEvent evt) {
        log.info("policy.issued reçu : policy={}, propriete={}", evt.policyId(), evt.proprieteId());

        if (evt.proprieteId() == null) {
            throw new AmqpRejectAndDontRequeueException("proprieteId manquant");  // -> DLQ direct
        }
        try {
            proprieteService.marquerAssuree(evt.proprieteId(), evt.quoteId());
        } catch (ResponseStatusException e) {   // propriété inexistante : inutile de réessayer
            throw new AmqpRejectAndDontRequeueException(e.getReason(), e);
        }
        // retour normal => ack automatique (après traitement)
    }
}