package tn.esprit.policyservice.web.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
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

    @NotNull(message = "proprieteId est obligatoire")
    @Positive(message = "proprieteId doit être positif")
    private Long proprieteId;

    @NotNull(message = "proprietaireId est obligatoire")
    @Positive(message = "proprietaireId doit être positif")
    private Long proprietaireId;

    @NotNull(message = "quoteId est obligatoire")
    @Positive(message = "quoteId doit être positif")
    private Long quoteId;

    @NotBlank(message = "zoneId est obligatoire")
    @Size(max = 50, message = "zoneId ne doit pas dépasser 50 caractères")
    private String zoneId;

    @NotNull(message = "insuredValue est obligatoire")
    @Positive(message = "insuredValue doit être strictement positif")
    @Digits(integer = 12, fraction = 2, message = "insuredValue : 12 chiffres et 2 décimales maximum")
    private BigDecimal insuredValue;

    @NotNull(message = "annualPremium est obligatoire")
    @Positive(message = "annualPremium doit être strictement positif")
    @Digits(integer = 12, fraction = 2, message = "annualPremium : 12 chiffres et 2 décimales maximum")
    private BigDecimal annualPremium;

    @NotNull(message = "coverageLimit est obligatoire")
    @Positive(message = "coverageLimit doit être strictement positif")
    @Digits(integer = 12, fraction = 2, message = "coverageLimit : 12 chiffres et 2 décimales maximum")
    private BigDecimal coverageLimit;

    @NotNull(message = "deductible est obligatoire")
    @PositiveOrZero(message = "deductible doit être positif ou nul")
    @Digits(integer = 12, fraction = 2, message = "deductible : 12 chiffres et 2 décimales maximum")
    private BigDecimal deductible;

    @NotNull(message = "hazard est obligatoire")
    private Hazard hazard;

    @NotNull(message = "startDate est obligatoire")
    private LocalDate startDate;

    @NotNull(message = "endDate est obligatoire")
    private LocalDate endDate;

    @JsonIgnore
    @AssertTrue(message = "endDate doit être postérieure à startDate")
    public boolean isEndDateAfterStartDate() {
        return startDate == null || endDate == null || endDate.isAfter(startDate);
    }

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