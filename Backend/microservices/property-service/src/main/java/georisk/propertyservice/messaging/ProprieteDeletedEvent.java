package georisk.propertyservice.messaging;

/** Événement propriete.deleted : même contrat que dans le PDF, un seul champ. */
public record ProprieteDeletedEvent(Long proprieteId) {}