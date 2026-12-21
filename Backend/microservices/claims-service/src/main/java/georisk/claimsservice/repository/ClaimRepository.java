package georisk.claimsservice.repository;

import georisk.claimsservice.domain.entities.Claim;
import georisk.claimsservice.domain.enums.ClaimStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClaimRepository extends JpaRepository<Claim, Long> {

    boolean existsByClaimNumber(String claimNumber);

    boolean existsByAlertIdAndPolicyId(String alertId, Long policyId);

    // utilisé par la tâche planifiée : sinistres en attente de vérification
    List<Claim> findByStatus(ClaimStatus status);

    // sinistres d'un propriétaire, du plus récent au plus ancien (page "Mes sinistres")
    List<Claim> findByProprietaireIdOrderByIdDesc(Long proprietaireId);

    // Keycloak : sinistres du client connecté (claim "sub" du jeton), du plus récent au plus ancien
    List<Claim> findByKeycloakUserIdOrderByIdDesc(String keycloakUserId);

    // ADMIN : tous les sinistres, du plus récent au plus ancien
    List<Claim> findAllByOrderByIdDesc();
}