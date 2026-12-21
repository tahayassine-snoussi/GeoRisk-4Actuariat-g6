package tn.esprit.policyservice.messaging;

import java.time.LocalDateTime;

/**
 * Événement hazard.alert.issued publié par MS5 (risk-engine) sur georisk.events.
 * Envoyé à la création de l'alerte, puis une 2e fois (même alertId) si elle passe d'ORANGE à RED.
 * Dates en UTC sans fuseau.
 */
public record HazardAlertIssuedEvent(String eventId, String alertId, String zoneId, String hazard,
                                     String level, Double probability, LocalDateTime validFrom,
                                     LocalDateTime validTo, LocalDateTime occurredAt) {
}
