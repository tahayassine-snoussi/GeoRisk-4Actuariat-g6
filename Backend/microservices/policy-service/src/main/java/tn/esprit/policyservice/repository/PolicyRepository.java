package tn.esprit.policyservice.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.enums.PolicyStatus;

import java.util.List;

public interface PolicyRepository extends JpaRepository<Policy, Long> {

    boolean existsByQuoteId(Long quoteId);

    List<Policy> findByZoneIdAndStatus(String zoneId, PolicyStatus status);

    long countByStatus(PolicyStatus status);
}