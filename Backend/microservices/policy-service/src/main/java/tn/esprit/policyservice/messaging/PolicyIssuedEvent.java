package tn.esprit.policyservice.messaging;

/**
 * Événement policy.issued (contrat avec property-service et pricing-service).
 * Mêmes noms et types que georisk.propertyservice.messaging.PolicyIssuedEvent : ne pas modifier.
 */
public record PolicyIssuedEvent(
        String eventId,
        Long policyId,
        String policyNumber,
        Long proprieteId,
        Long proprietaireId,
        Long quoteId
) {}
