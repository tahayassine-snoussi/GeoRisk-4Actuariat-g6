package tn.esprit.policyservice.web.dto;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.enums.PolicyStatus;

import java.math.BigDecimal;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PolicyPatchRequest {

    @Positive(message = "annualPremium doit être strictement positif")
    @Digits(integer = 12, fraction = 2, message = "annualPremium : 12 chiffres et 2 décimales maximum")
    private BigDecimal annualPremium;

    @Positive(message = "coverageLimit doit être strictement positif")
    @Digits(integer = 12, fraction = 2, message = "coverageLimit : 12 chiffres et 2 décimales maximum")
    private BigDecimal coverageLimit;

    @PositiveOrZero(message = "deductible doit être positif ou nul")
    @Digits(integer = 12, fraction = 2, message = "deductible : 12 chiffres et 2 décimales maximum")
    private BigDecimal deductible;

    private PolicyStatus status;

    @JsonIgnore
    @AssertTrue(message = "Au moins un champ doit être renseigné (annualPremium, coverageLimit, deductible, status)")
    public boolean isAtLeastOneFieldPresent() {
        return annualPremium != null || coverageLimit != null || deductible != null || status != null;
    }
}