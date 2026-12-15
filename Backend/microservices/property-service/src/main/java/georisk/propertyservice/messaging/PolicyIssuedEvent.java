package georisk.propertyservice.messaging;

public record PolicyIssuedEvent(
        String eventId,
        Long policyId,
        String policyNumber,
        Long proprieteId,
        Long proprietaireId,
        Long quoteId
) {}