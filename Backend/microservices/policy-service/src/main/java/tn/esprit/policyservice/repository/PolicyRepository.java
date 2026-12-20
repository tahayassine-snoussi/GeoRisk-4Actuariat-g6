package tn.esprit.policyservice.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import tn.esprit.policyservice.domain.entities.Policy;
import tn.esprit.policyservice.domain.enums.PolicyStatus;

import java.util.List;

public interface PolicyRepository extends JpaRepository<Policy, Long> {

    boolean existsByQuoteId(Long quoteId);

    List<Policy> findByZoneIdAndStatus(String zoneId, PolicyStatus status);

    long countByStatus(PolicyStatus status);

    /** Filtres optionnels (null = ignoré), tri par id décroissant. */
    @Query("""
            select p from Policy p
            where (:proprietaireId is null or p.proprietaireId = :proprietaireId)
              and (:proprieteId is null or p.proprieteId = :proprieteId)
              and (:status is null or p.status = :status)
              and (:zoneId is null or p.zoneId = :zoneId)
              and (:keycloakUserId is null or p.keycloakUserId = :keycloakUserId)
            order by p.id desc
            """)
    List<Policy> search(@Param("proprietaireId") Long proprietaireId,
                        @Param("proprieteId") Long proprieteId,
                        @Param("status") PolicyStatus status,
                        @Param("zoneId") String zoneId,
                        @Param("keycloakUserId") String keycloakUserId);
}