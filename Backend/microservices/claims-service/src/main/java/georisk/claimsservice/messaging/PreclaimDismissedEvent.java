package georisk.claimsservice.messaging;

/** claim.preclaim.dismissed (MS4 -> MS5) : le propriétaire écarte un pré-sinistre. */
public record PreclaimDismissedEvent(String eventId, Long claimId, String zoneId, String alertId) {
}