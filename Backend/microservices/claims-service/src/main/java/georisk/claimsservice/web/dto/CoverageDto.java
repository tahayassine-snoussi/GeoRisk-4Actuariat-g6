package georisk.claimsservice.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Réponse de policy-service (MS2) pour S6 : GET /internal/policies/{id}/coverage.
 * proprietaireId sert à vérifier que la police appartient au propriétaire du sinistre.
 * zoneId sert à remplir la zone du sinistre (obligatoire pour claim.settled vers MS5).
 */
public record CoverageDto(
        Long policyId,
        BigDecimal coverageLimit,
        BigDecimal deductible,
        String status,          // PROPOSED, ACTIVE, REFUSED, EXPIRED, CANCELLED
        LocalDate startDate,
        LocalDate endDate,
        Long proprietaireId,
        String zoneId) {
}