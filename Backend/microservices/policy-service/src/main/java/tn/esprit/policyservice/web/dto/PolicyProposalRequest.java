package tn.esprit.policyservice.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.enums.Hazard;

import java.math.BigDecimal;
import java.time.LocalDate;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PolicyProposalRequest {

    @NotNull
    private Long proprieteId;

    @NotNull
    private Long proprietaireId;

    @NotNull
    private Long quoteId;

    @NotBlank
    private String zoneId;

    @NotNull
    @Positive
    private BigDecimal insuredValue;

    @NotNull
    @Positive
    private BigDecimal annualPremium;

    @NotNull
    @Positive
    private BigDecimal coverageLimit;

    @NotNull
    @PositiveOrZero
    private BigDecimal deductible;

    @NotNull
    private Hazard hazard;

    @NotNull
    private LocalDate startDate;

    @NotNull
    private LocalDate endDate;

    public Policy toEntity() {
        Policy p = new Policy();
        p.setProprieteId(proprieteId);
        p.setProprietaireId(proprietaireId);
        p.setQuoteId(quoteId);
        p.setZoneId(zoneId);
        p.setInsuredValue(insuredValue);
        p.setAnnualPremium(annualPremium);
        p.setCoverageLimit(coverageLimit);
        p.setDeductible(deductible);
        p.setHazard(hazard);
        p.setStartDate(startDate);
        p.setEndDate(endDate);
        return p;
    }
}