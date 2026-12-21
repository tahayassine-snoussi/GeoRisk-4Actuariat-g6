package georisk.claimsservice.messaging;

import java.time.LocalDateTime;

/** hazard.alert.issued publié par MS5. Peut arriver 2 fois (même alertId) si ORANGE -> RED. Dates en UTC. */
public record HazardAlertIssuedEvent(String eventId, String alertId, String zoneId, String hazard,
                                     String level, Double probability, LocalDateTime validFrom,
                                     LocalDateTime validTo, LocalDateTime occurredAt) {
}