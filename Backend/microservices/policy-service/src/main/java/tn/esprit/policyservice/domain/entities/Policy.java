package tn.esprit.policyservice.domain.entities;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.policyservice.domain.enums.Hazard;
import tn.esprit.policyservice.domain.enums.PolicyStatus;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

@Entity
@Getter @Setter @NoArgsConstructor
public class Policy {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String policyNumber;

    private Long proprieteId;
    private Long proprietaireId;

    /** Identifiant Keycloak (claim sub du JWT) du client qui a créé la proposition. */
    private String keycloakUserId;

    @Column(unique = true)
    private Long quoteId;

    private String zoneId;
    private BigDecimal insuredValue;
    private BigDecimal annualPremium;
    private BigDecimal coverageLimit;
    private BigDecimal deductible;

    @Enumerated(EnumType.STRING)
    private Hazard hazard;

    private LocalDate startDate;
    private LocalDate endDate;

    @Enumerated(EnumType.STRING)
    private PolicyStatus status;

    @OneToMany(mappedBy = "policy", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<PolicyAlertFlag> alertFlags = new ArrayList<>();
}