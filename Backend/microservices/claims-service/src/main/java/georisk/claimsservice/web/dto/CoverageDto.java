package georisk.claimsservice.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Réponse de policy-service (MS2) pour S6 : GET /internal/policies/{id}/coverage.
 * zoneId sert à remplir la zone du sinistre (obligatoire pour claim.settled vers MS5).
 */
public record CoverageDto(
        Long policyId,
        BigDecimal coverageLimit,
        BigDecimal deductible,
        String status,          // PROPOSED, ACTIVE, REFUSED, EXPIRED, CANCELLED
        LocalDate startDate,
        LocalDate endDate,
        String zoneId) {        // à ajouter côté MS2 (CoverageResponse) ; null tant que MS2 ne l'envoie pas
}