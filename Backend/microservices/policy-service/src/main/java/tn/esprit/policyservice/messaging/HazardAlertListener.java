package tn.esprit.policyservice.messaging;

import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.entities.PolicyAlertFlag;
import tn.esprit.policyservice.domain.enums.AlertLevel;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.repository.PolicyRepository;

import java.time.LocalDateTime;
import java.util.List;

/**
 * Consomme hazard.alert.issued : pose (ou met à jour) un PolicyAlertFlag sur chaque police ACTIVE de la zone.
 * Idempotent : un flag par (alertId, police), le même message reçu deux fois ne crée rien de plus.
 */
@Slf4j
@Component
public class HazardAlertListener {

    private final PolicyRepository repository;

    public HazardAlertListener(PolicyRepository repository) {
        this.repository = repository;
    }

    @RabbitListener(queues = "${policy.messaging.hazard-alert-queue}")
    @Transactional
    public void onHazardAlert(HazardAlertIssuedEvent event) {
        if (event == null || isBlank(event.alertId()) || isBlank(event.zoneId()) || event.validTo() == null) {
            log.warn("hazard.alert.issued incomplet, ignoré : {}", event);
            return;
        }
        AlertLevel level = parseLevel(event.level());
        if (level == null) {
            log.warn("hazard.alert.issued avec un niveau inconnu ({}), ignoré : alertId={}",
                    event.level(), event.alertId());
            return;
        }

        List<Policy> policies = repository.findByZoneIdAndStatus(event.zoneId(), PolicyStatus.ACTIVE);
        int created = 0;
        int updated = 0;
        for (Policy policy : policies) {
            PolicyAlertFlag flag = policy.getAlertFlags().stream()
                    .filter(f -> event.alertId().equals(f.getAlertId()))
                    .findFirst()
                    .orElse(null);
            if (flag == null) {
                flag = new PolicyAlertFlag();
                flag.setAlertId(event.alertId());
                flag.setFlaggedAt(LocalDateTime.now());
                flag.setPolicy(policy);
                policy.getAlertFlags().add(flag);
                created++;
            } else {
                updated++;
            }
            flag.setLevel(level);
            flag.setValidTo(event.validTo());
        }
        // Flags enregistrés par cascade au commit
        repository.saveAll(policies);
        log.info("Alerte {} {} zone {} : {} flag(s) créé(s), {} mis à jour",
                event.alertId(), level, event.zoneId(), created, updated);
    }

    private static AlertLevel parseLevel(String level) {
        if (level == null) {
            return null;
        }
        try {
            return AlertLevel.valueOf(level.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}
