package tn.esprit.policyservice.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.entities.PolicyAlertFlag;
import tn.esprit.policyservice.domain.enums.AlertLevel;
import tn.esprit.policyservice.domain.enums.Hazard;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.repository.PolicyRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Slf4j
@Component
@ConditionalOnProperty(name = "policy.demo-data.enabled", havingValue = "true", matchIfMissing = true)
public class DemoDataLoader implements CommandLineRunner {

    private final PolicyRepository repository;

    public DemoDataLoader(PolicyRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(String... args) {
        if (repository.count() > 0) {
            log.info("Données de démo ignorées : la base contient déjà des polices");
            return;
        }
        LocalDate today = LocalDate.now();

        Policy p1 = policy("POL-DEMO0001", 1L, 1L, 1001L, "TUNIS-01", "250000", "1200", "200000", "500",
                PolicyStatus.ACTIVE, today.minusMonths(2), today.plusMonths(10));
        addAlert(p1, "ALERT-DEMO-001", AlertLevel.ORANGE);

        Policy p2 = policy("POL-DEMO0002", 2L, 1L, 1002L, "TUNIS-01", "180000", "900", "150000", "400",
                PolicyStatus.ACTIVE, today.minusMonths(1), today.plusMonths(11));

        Policy p3 = policy("POL-DEMO0003", 3L, 2L, 1003L, "SFAX-02", "320000", "1750", "280000", "700",
                PolicyStatus.ACTIVE, today.minusMonths(4), today.plusMonths(8));

        Policy p4 = policy("POL-DEMO0004", 4L, 3L, 1004L, "SOUSSE-01", "210000", "1050", "180000", "450",
                PolicyStatus.PROPOSED, today, today.plusYears(1));

        Policy p5 = policy("POL-DEMO0005", 5L, 2L, 1005L, "TUNIS-01", "150000", "800", "120000", "300",
                PolicyStatus.EXPIRED, today.minusYears(1).minusMonths(1), today.minusMonths(1));

        Policy p6 = policy("POL-DEMO0006", 6L, 4L, 1006L, "NABEUL-01", "275000", "1400", "230000", "600",
                PolicyStatus.CANCELLED, today.minusMonths(6), today.plusMonths(6));

        repository.saveAll(List.of(p1, p2, p3, p4, p5, p6));
        log.info("Données de démo chargées : 6 polices (3 ACTIVE, 1 PROPOSED, 1 EXPIRED, 1 CANCELLED)");
    }

    private Policy policy(String number, Long proprieteId, Long proprietaireId, Long quoteId, String zoneId,
                          String insuredValue, String premium, String coverageLimit, String deductible,
                          PolicyStatus status, LocalDate start, LocalDate end) {
        Policy p = new Policy();
        p.setPolicyNumber(number);
        p.setProprieteId(proprieteId);
        p.setProprietaireId(proprietaireId);
        p.setQuoteId(quoteId);
        p.setZoneId(zoneId);
        p.setInsuredValue(new BigDecimal(insuredValue));
        p.setAnnualPremium(new BigDecimal(premium));
        p.setCoverageLimit(new BigDecimal(coverageLimit));
        p.setDeductible(new BigDecimal(deductible));
        p.setHazard(Hazard.FLOOD);
        p.setStartDate(start);
        p.setEndDate(end);
        p.setStatus(status);
        return p;
    }

    private void addAlert(Policy policy, String alertId, AlertLevel level) {
        PolicyAlertFlag flag = new PolicyAlertFlag();
        flag.setAlertId(alertId);
        flag.setLevel(level);
        flag.setFlaggedAt(LocalDateTime.now());
        flag.setValidTo(LocalDateTime.now().plusDays(3));
        flag.setPolicy(policy);
        policy.getAlertFlags().add(flag);
    }
}