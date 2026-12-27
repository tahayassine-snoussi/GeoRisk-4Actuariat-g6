package tn.esprit.policyservice.web.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.entities.PolicyAlertFlag;
import tn.esprit.policyservice.domain.enums.Hazard;
import tn.esprit.policyservice.domain.enums.PolicyStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PolicyResponse {

    private Long id;
    private String policyNumber;
    private Long proprieteId;
    private Long proprietaireId;
    /** Compte Keycloak du propriétaire : MS4 (S7) l'utilise pour lui montrer les pré-sinistres ouverts par une alerte. */
    private String keycloakUserId;
    private Long quoteId;
    private String zoneId;
    private BigDecimal insuredValue;
    private BigDecimal annualPremium;
    private BigDecimal coverageLimit;
    private BigDecimal deductible;
    private Hazard hazard;
    private LocalDate startDate;
    private LocalDate endDate;
    private PolicyStatus status;
    /** Alertes actives seulement (maintenant < validTo). */
    private List<PolicyAlertFlagResponse> alertFlags;

    public static PolicyResponse from(Policy p) {
        return new PolicyResponse(
                p.getId(), p.getPolicyNumber(), p.getProprieteId(), p.getProprietaireId(), p.getKeycloakUserId(),
                p.getQuoteId(), p.getZoneId(), p.getInsuredValue(), p.getAnnualPremium(),
                p.getCoverageLimit(), p.getDeductible(), p.getHazard(),
                p.getStartDate(), p.getEndDate(), p.getStatus(),
                p.getAlertFlags().stream()
                        .filter(PolicyAlertFlag::isActive)
                        .map(PolicyAlertFlagResponse::from)
                        .toList());
    }
}