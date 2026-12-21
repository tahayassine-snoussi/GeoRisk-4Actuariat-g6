package tn.esprit.georisk.pricingservice.listener;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.AmqpRejectAndDontRequeueException;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import tn.esprit.georisk.pricingservice.config.RabbitMQConfig;
import tn.esprit.georisk.pricingservice.messaging.ZoneUpdatedEvent;
import tn.esprit.georisk.pricingservice.service.interfaces.IZoneRiskCacheService;

/**
 * Écoute risk.zone.updated (MS5) : met à jour le cache ZoneRiskCache.
 * Les nouveaux devis utilisent ce score si MS5 est indisponible ; les devis existants
 * gardent leur score figé (aucun recalcul ici).
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class ZoneUpdatedListener {

    private final IZoneRiskCacheService zoneRiskCacheService;

    @RabbitListener(queues = RabbitMQConfig.ZONE_UPDATED_QUEUE)
    public void onZoneUpdated(ZoneUpdatedEvent evt) {
        if (evt.zoneId() == null || evt.zoneId().isBlank()) {
            throw new AmqpRejectAndDontRequeueException("zoneId manquant");                  // -> DLQ
        }
        if (evt.score() == null || evt.score() < 0 || evt.score() > 100) {
            throw new AmqpRejectAndDontRequeueException("score invalide : " + evt.score());  // -> DLQ
        }
        zoneRiskCacheService.upsertFromRiskEngine(evt.zoneId(), evt.score());
        log.info("risk.zone.updated reçu : zone={}, score {} -> {} (event {})",
                evt.zoneId(), evt.previousScore(), evt.score(), evt.eventId());
    }
}
