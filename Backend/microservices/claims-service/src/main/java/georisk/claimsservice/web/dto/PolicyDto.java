package georisk.claimsservice.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Réponse de policy-service (MS2) pour S7 : GET /internal/policies?zoneId=&status=ACTIVE.
 * keycloakUserId permet au propriétaire de voir dans « Mes sinistres » les pré-sinistres ouverts par une alerte.
 */
public record PolicyDto(
        Long id,
        String policyNumber,
        Long proprieteId,
        Long proprietaireId,
        String zoneId,
        BigDecimal coverageLimit,
        BigDecimal deductible,
        String status,
        LocalDate startDate,
        LocalDate endDate,
        String keycloakUserId) { // à ajouter côté MS2 (PolicyResponse) ; null tant que MS2 ne l'envoie pas
}