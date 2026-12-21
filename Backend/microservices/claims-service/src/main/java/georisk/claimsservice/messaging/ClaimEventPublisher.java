package georisk.claimsservice.messaging;

import georisk.claimsservice.domain.entities.Claim;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Publie claim.settled et claim.preclaim.dismissed APRÈS l'enregistrement en base.
 * Publication « au mieux » (comme MS2) : si RabbitMQ est arrêté, on journalise sans faire échouer l'appel HTTP.
 */
@Slf4j
@Component
public class ClaimEventPublisher {

    private final RabbitTemplate rabbitTemplate;
    private final String exchange;
    private final String settledKey;
    private final String dismissedKey;

    public ClaimEventPublisher(RabbitTemplate rabbitTemplate,
                               @Value("${claims.messaging.exchange}") String exchange,
                               @Value("${claims.messaging.claim-settled-routing-key}") String settledKey,
                               @Value("${claims.messaging.preclaim-dismissed-routing-key}") String dismissedKey) {
        this.rabbitTemplate = rabbitTemplate;
        this.exchange = exchange;
        this.settledKey = settledKey;
        this.dismissedKey = dismissedKey;
    }

    public void publishClaimSettled(Claim claim) {
        if (!hasZone(claim, settledKey)) {
            return;
        }
        if (claim.getPaidAmount() == null) {
            log.warn("{} non publié pour le sinistre {} : paidAmount manquant", settledKey, claim.getId());
            return;
        }
        send(settledKey, claim.getId(), new ClaimSettledEvent(UUID.randomUUID().toString(), claim.getId(),
                claim.getZoneId(), claim.getAlertId(), claim.getPaidAmount()));
    }

    public void publishPreclaimDismissed(Claim claim) {
        if (!hasZone(claim, dismissedKey)) {
            return;
        }
        send(dismissedKey, claim.getId(), new PreclaimDismissedEvent(UUID.randomUUID().toString(),
                claim.getId(), claim.getZoneId(), claim.getAlertId()));
    }

    // MS5 a besoin de la zone : sans elle, le message finirait dans sa file d'erreurs
    private boolean hasZone(Claim claim, String routingKey) {
        if (claim.getZoneId() == null || claim.getZoneId().isBlank()) {
            log.warn("{} non publié pour le sinistre {} : zoneId manquant", routingKey, claim.getId());
            return false;
        }
        return true;
    }

    private void send(String routingKey, Long claimId, Object event) {
        try {
            rabbitTemplate.convertAndSend(exchange, routingKey, event);
            log.info("{} publié pour le sinistre {} : {}", routingKey, claimId, event);
        } catch (Exception e) {
            log.error("Échec de publication de {} pour le sinistre {} : {}", routingKey, claimId, e.getMessage());
        }
    }
}