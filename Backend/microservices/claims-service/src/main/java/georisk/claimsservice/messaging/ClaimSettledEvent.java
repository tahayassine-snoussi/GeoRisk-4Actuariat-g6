package georisk.claimsservice.messaging;

import java.math.BigDecimal;

/** claim.settled (MS4 -> MS5) : sinistre payé. alertId = null pour une déclaration du propriétaire. */
public record ClaimSettledEvent(String eventId, Long claimId, String zoneId,
                                String alertId, BigDecimal paidAmount) {
}