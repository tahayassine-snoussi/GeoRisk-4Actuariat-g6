package tn.esprit.policyservice.web.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.entities.PolicyAlertFlag;
import tn.esprit.policyservice.domain.enums.AlertLevel;

import java.time.LocalDateTime;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class PolicyAlertFlagResponse {

    private Long id;
    private String alertId;
    private AlertLevel level;
    private LocalDateTime flaggedAt;
    private LocalDateTime validTo;

    public static PolicyAlertFlagResponse from(PolicyAlertFlag f) {
        return new PolicyAlertFlagResponse(f.getId(), f.getAlertId(), f.getLevel(), f.getFlaggedAt(), f.getValidTo());
    }
}
