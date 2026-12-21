package georisk.claimsservice.client;

/**
 * Les deux champs utiles d'un Proprietaire de property-service (MS1).
 * Les autres champs du JSON (nom, email...) sont ignorés.
 */
public record ProprietaireRef(Long idProprietaire, String keycloakUserId) {
}