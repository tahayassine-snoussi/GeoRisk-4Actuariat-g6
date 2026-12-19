package georisk.claimsservice.web.controller;

import georisk.claimsservice.domain.entities.Claim;
import georisk.claimsservice.service.interfaces.IClaimService;
import georisk.claimsservice.web.dto.ClaimDetailsResponse;
import georisk.claimsservice.web.dto.CoverageDto;
import georisk.claimsservice.web.dto.PolicyDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/claims")
@RequiredArgsConstructor
public class ClaimRestController {

    private final IClaimService claimService;

    // ------------------------- CRUD -------------------------

    @GetMapping
    public List<Claim> getAllClaims() {
        return claimService.retrieveAllClaims();
    }

    @GetMapping("/{id}")
    public Claim getClaim(@PathVariable Long id) {
        return claimService.retrieveClaim(id);
    }

    // Sinistres d'un propriétaire (page "Mes sinistres" du frontend)
    @GetMapping("/proprietaire/{proprietaireId}")
    public List<Claim> getClaimsByProprietaire(@PathVariable Long proprietaireId) {
        return claimService.retrieveClaimsByProprietaire(proprietaireId);
    }

    // Déclarer un sinistre (règles métier + appel S6 vers policy-service)
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Claim addClaim(@Valid @RequestBody Claim claim) {
        return claimService.addClaim(claim);
    }

    @PutMapping("/{id}")
    public Claim updateClaim(@PathVariable Long id, @Valid @RequestBody Claim claim) {
        return claimService.updateClaim(id, claim);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteClaim(@PathVariable Long id) {
        claimService.removeClaim(id);
    }

    // ------------- Communication synchrone (policy-service) -------------

    // S6 : garantie d'une police, lue chez policy-service
    @GetMapping("/policies/{policyId}/coverage")
    public CoverageDto getPolicyCoverage(@PathVariable Long policyId) {
        return claimService.retrievePolicyCoverage(policyId);
    }

    // S7 : polices actives d'une zone, lues chez policy-service
    @GetMapping("/policies")
    public List<PolicyDto> getActivePolicies(@RequestParam String zoneId) {
        return claimService.retrieveActivePolicies(zoneId);
    }

    // Un sinistre enrichi avec la garantie de sa police
    @GetMapping("/{id}/details")
    public ClaimDetailsResponse getClaimDetails(@PathVariable Long id) {
        return claimService.retrieveClaimDetails(id);
    }

    // Lancer tout de suite la revérification des sinistres PENDING_CHECK (pour les tests)
    @PostMapping("/pending-check")
    public Map<String, Integer> recheckPendingClaims() {
        return Map.of("updatedClaims", claimService.recheckPendingClaims());
    }
}