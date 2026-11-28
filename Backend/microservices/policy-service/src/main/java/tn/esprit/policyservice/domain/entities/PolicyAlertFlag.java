package tn.esprit.policyservice.domain.entities;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.enums.AlertLevel;

import java.time.LocalDateTime;

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = {"alertId", "policy_id"}))
@Getter @Setter @NoArgsConstructor
public class PolicyAlertFlag {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String alertId;

    @Enumerated(EnumType.STRING)
    private AlertLevel level;

    private LocalDateTime flaggedAt;
    private LocalDateTime validTo;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "policy_id")
    private Policy policy;

    /** Actif tant que maintenant < validTo (règle du diagramme). */
    public boolean isActive() {
        return LocalDateTime.now().isBefore(validTo);
    }
}