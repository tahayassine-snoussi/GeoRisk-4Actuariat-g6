package georisk.claimsservice.service.interfaces;

import georisk.claimsservice.domain.entities.Claim;
import georisk.claimsservice.messaging.HazardAlertIssuedEvent;
import georisk.claimsservice.security.CurrentUser;
import georisk.claimsservice.web.dto.ClaimDetailsResponse;
import georisk.claimsservice.web.dto.CoverageDto;
import georisk.claimsservice.web.dto.PolicyDto;

import java.util.List;

public interface IClaimService {

    // --- Lecture filtrée par le jeton (CLIENT : seulement ses sinistres, ADMIN : tout) ---

    /** ADMIN : tous les sinistres. CLIENT : seulement les siens. */
    List<Claim> retrieveAllClaims(CurrentUser user);

    /** Les sinistres de l'utilisateur connecté (page « Mes sinistres », même pour un ADMIN). */
    List<Claim> retrieveMyClaims(CurrentUser user);

    /** 404 si le sinistre n'existe pas, ou s'il n'appartient pas au CLIENT qui le demande. */
    Claim retrieveClaim(Long id, CurrentUser user);

    ClaimDetailsResponse retrieveClaimDetails(Long id, CurrentUser user);

    // --- Déclaration : le propriétaire vient du jeton (CLIENT) ou du corps (ADMIN) ---
    Claim addClaim(Claim claim, CurrentUser user);

    // --- Cycle de vie d'un pré-sinistre (CLIENT sur SON sinistre, ou ADMIN) ---

    /** PRE_OPENED -> DECLARED : le propriétaire confirme le sinistre ouvert par une alerte. */
    Claim confirmPreClaim(Long id, CurrentUser user);

    /** PRE_OPENED -> DISMISSED : le propriétaire écarte le sinistre ; publie claim.preclaim.dismissed. */
    Claim dismissPreClaim(Long id, CurrentUser user);

    // --- Réservé à ADMIN (contrôlé par @PreAuthorize dans les contrôleurs) ---
    Claim retrieveClaim(Long id);

    List<Claim> retrieveClaimsByProprietaire(Long proprietaireId);

    Claim updateClaim(Long id, Claim claim);

    void removeClaim(Long id);

    /** ACCEPTED -> PAID (paiement simulé) ; publie claim.settled. */
    Claim payClaim(Long id);

    CoverageDto retrievePolicyCoverage(Long policyId);          // S6

    List<PolicyDto> retrieveActivePolicies(String zoneId);      // S7

    // --- Communication asynchrone : hazard.alert.issued RED (consommateur RabbitMQ, sans utilisateur) ---

    /** Un pré-sinistre PRE_OPENED par police ACTIVE de la zone (S7) ; retourne le nombre créé. */
    int openPreClaims(HazardAlertIssuedEvent event);

    // --- Repli PENDING_CHECK (tâche planifiée, sans utilisateur) ---
    int recheckPendingClaims();
}