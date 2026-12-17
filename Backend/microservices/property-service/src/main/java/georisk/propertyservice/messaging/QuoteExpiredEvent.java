package georisk.propertyservice.messaging;

/** Événement quote.expired publié par MS3 : { "quoteId": 26, "proprieteId": 1 } (contrat du PDF). */
public record QuoteExpiredEvent(Long quoteId, Long proprieteId) {}