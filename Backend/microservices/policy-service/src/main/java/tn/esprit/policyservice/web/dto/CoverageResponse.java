package tn.esprit.policyservice.web.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.enums.PolicyStatus;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class CoverageResponse {

    private Long policyId;
    private BigDecimal coverageLimit;
    private BigDecimal deductible;
    private PolicyStatus status;
    private LocalDate startDate;
    private LocalDate endDate;
    /** Propriétaire et zone du contrat : MS4 vérifie que le sinistre vient du bon client et de la bonne zone. */
    private Long proprietaireId;
    private String zoneId;

    public static CoverageResponse from(Policy p) {
        return new CoverageResponse(
                p.getId(), p.getCoverageLimit(), p.getDeductible(),
                p.getStatus(), p.getStartDate(), p.getEndDate(),
                p.getProprietaireId(), p.getZoneId());
    }
}