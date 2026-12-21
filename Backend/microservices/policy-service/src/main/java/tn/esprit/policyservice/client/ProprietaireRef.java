package tn.esprit.policyservice.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

/** Les seuls champs de Proprietaire (property-service) utiles à policy-service. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProprietaireRef(Long idProprietaire, String keycloakUserId) {
}
