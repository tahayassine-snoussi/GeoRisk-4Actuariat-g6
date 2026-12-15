package georisk.claimsservice.web.dto;

import georisk.claimsservice.domain.entities.Claim;

/**
 * Un sinistre enrichi avec la garantie de sa police (lue chez policy-service).
 */
public record ClaimDetailsResponse(Claim claim, CoverageDto policyCoverage) {
}