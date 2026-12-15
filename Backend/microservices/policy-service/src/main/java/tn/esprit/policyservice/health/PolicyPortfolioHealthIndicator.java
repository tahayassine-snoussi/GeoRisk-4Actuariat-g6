package tn.esprit.policyservice.health;

import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.repository.PolicyRepository;

@Component
public class PolicyPortfolioHealthIndicator implements HealthIndicator {

    private final PolicyRepository repository;

    public PolicyPortfolioHealthIndicator(PolicyRepository repository) {
        this.repository = repository;
    }

    @Override
    public Health health() {
        try {
            return Health.up()
                    .withDetail("totalPolicies", repository.count())
                    .withDetail("proposed", repository.countByStatus(PolicyStatus.PROPOSED))
                    .withDetail("active", repository.countByStatus(PolicyStatus.ACTIVE))
                    .withDetail("refused", repository.countByStatus(PolicyStatus.REFUSED))
                    .withDetail("expired", repository.countByStatus(PolicyStatus.EXPIRED))
                    .withDetail("cancelled", repository.countByStatus(PolicyStatus.CANCELLED))
                    .build();
        } catch (Exception e) {
            return Health.down().withException(e).build();
        }
    }
}