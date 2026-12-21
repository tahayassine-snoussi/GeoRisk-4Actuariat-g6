package georisk.claimsservice.messaging;

import georisk.claimsservice.service.interfaces.IClaimService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

/**
 * Consomme hazard.alert.issued : si RED, un pré-sinistre par police ACTIVE de la zone (S7).
 * Idempotent : existsByAlertIdAndPolicyId + contrainte unique (alert_id, policy_id).
 * Si policy-service est indisponible, l'exception fait rejouer le message 3 fois puis l'envoie en DLQ.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class HazardAlertListener {

    private final IClaimService claimService;

    @RabbitListener(queues = "${claims.messaging.hazard-alert-queue}")
    public void onHazardAlert(HazardAlertIssuedEvent event) {
        if (event == null || isBlank(event.alertId()) || isBlank(event.zoneId())) {
            log.warn("hazard.alert.issued incomplet, ignoré : {}", event);
            return;
        }
        if (!"RED".equalsIgnoreCase(event.level())) {
            log.info("Alerte {} {} zone {} : pas de pré-sinistre (seulement si RED)",
                    event.alertId(), event.level(), event.zoneId());
            return;
        }
        int created = claimService.openPreClaims(event);
        log.info("Alerte {} RED zone {} : {} pré-sinistre(s) créé(s)", event.alertId(), event.zoneId(), created);
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}