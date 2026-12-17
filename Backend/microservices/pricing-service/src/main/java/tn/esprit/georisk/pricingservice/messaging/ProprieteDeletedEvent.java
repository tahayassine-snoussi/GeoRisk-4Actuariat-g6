package tn.esprit.georisk.pricingservice.messaging;

/** Publié par MS1 quand un logement est supprimé. */
public record ProprieteDeletedEvent(Long proprieteId) {}