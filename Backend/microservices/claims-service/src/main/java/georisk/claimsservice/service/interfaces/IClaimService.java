package georisk.claimsservice.service.interfaces;

import georisk.claimsservice.domain.entities.Claim;
import georisk.claimsservice.web.dto.ClaimDetailsResponse;
import georisk.claimsservice.web.dto.CoverageDto;
import georisk.claimsservice.web.dto.PolicyDto;

import java.util.List;

public interface IClaimService {

    // --- CRUD ---
    List<Claim> retrieveAllClaims();

    Claim retrieveClaim(Long id);

    List<Claim> retrieveClaimsByProprietaire(Long proprietaireId);

    Claim addClaim(Claim claim);

    Claim updateClaim(Long id, Claim claim);

    void removeClaim(Long id);

    // --- Appels synchrones vers policy-service (MS2) ---
    CoverageDto retrievePolicyCoverage(Long policyId);          // S6

    List<PolicyDto> retrieveActivePolicies(String zoneId);      // S7

    ClaimDetailsResponse retrieveClaimDetails(Long id);         // sinistre + garantie

    // --- Repli PENDING_CHECK ---
    int recheckPendingClaims();
}