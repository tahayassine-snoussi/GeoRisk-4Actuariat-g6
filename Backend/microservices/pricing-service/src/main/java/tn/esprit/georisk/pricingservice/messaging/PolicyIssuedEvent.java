package tn.esprit.georisk.pricingservice.messaging;

/** Message publié par MS2 quand un contrat est émis (mêmes champs que dans MS1). */
public record PolicyIssuedEvent(
        String eventId,
        Long policyId,
        String policyNumber,
        Long proprieteId,
        Long proprietaireId,
        Long quoteId
) {}