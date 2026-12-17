package tn.esprit.georisk.pricingservice.messaging;

/** Publié par MS3 quand un devis VALID dépasse sa date de validité. */
public record QuoteExpiredEvent(Long quoteId, Long proprieteId) {}