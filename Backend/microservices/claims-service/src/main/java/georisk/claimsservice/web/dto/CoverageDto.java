package georisk.claimsservice.web.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Réponse de policy-service (MS2) pour S6 : GET /internal/policies/{id}/coverage.
 */
public record CoverageDto(
        Long policyId,
        BigDecimal coverageLimit,
        BigDecimal deductible,
        String status,          // PROPOSED, ACTIVE, REFUSED, EXPIRED, CANCELLED
        LocalDate startDate,
        LocalDate endDate) {
}