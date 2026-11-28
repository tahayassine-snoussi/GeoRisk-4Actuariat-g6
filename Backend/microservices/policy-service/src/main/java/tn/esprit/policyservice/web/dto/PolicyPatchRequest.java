package tn.esprit.policyservice.web.dto;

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

    private BigDecimal annualPremium;
    private BigDecimal coverageLimit;
    private BigDecimal deductible;
    private PolicyStatus status;
}