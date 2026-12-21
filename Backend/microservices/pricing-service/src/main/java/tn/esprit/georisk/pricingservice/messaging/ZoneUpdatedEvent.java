package tn.esprit.georisk.pricingservice.messaging;

/**
 * Message publié par MS5 (risk-engine, Python) quand le score d'une zone change.
 * occurredAt est gardé en texte (ISO 8601 avec fuseau) : il ne sert qu'aux logs.
 */
public record ZoneUpdatedEvent(
        String eventId,
        String zoneId,
        Integer score,
        Integer previousScore,
        String occurredAt
) {}
