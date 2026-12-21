package georisk.claimsservice.web.controller;

import georisk.claimsservice.domain.entities.Claim;
import georisk.claimsservice.security.CurrentUser;
import georisk.claimsservice.service.interfaces.IClaimService;
import georisk.claimsservice.web.dto.ClaimDetailsResponse;
import georisk.claimsservice.web.dto.CoverageDto;
import georisk.claimsservice.web.dto.PolicyDto;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/**
 * Sinistres. Le jeton Keycloak est obligatoire partout (SecurityConfig) ;
 * CLIENT : déclare et consulte SES sinistres ; ADMIN (assureur / expert) : tout le reste.
 */
@RestController
@RequestMapping("/api/claims")
@RequiredArgsConstructor
public class ClaimRestController {

    private final IClaimService claimService;

    // ------------------- CLIENT et ADMIN (filtré par le jeton) -------------------

    // ADMIN : tous les sinistres ; CLIENT : seulement les siens
    @GetMapping
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public List<Claim> getAllClaims(JwtAuthenticationToken auth) {
        return claimService.retrieveAllClaims(CurrentUser.from(auth));
    }

    // Page « Mes sinistres » : les sinistres de l'utilisateur connecté (même s'il est ADMIN)
    @GetMapping("/mine")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public List<Claim> getMyClaims(JwtAuthenticationToken auth) {
        return claimService.retrieveMyClaims(CurrentUser.from(auth));
    }

    // 404 si le sinistre appartient à un autre client
    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public Claim getClaim(@PathVariable Long id, JwtAuthenticationToken auth) {
        return claimService.retrieveClaim(id, CurrentUser.from(auth));
    }

    // Déclarer un sinistre (règles métier + appel S6 ; propriétaire lu dans le jeton)
    @PostMapping
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public Claim addClaim(@Valid @RequestBody Claim claim, JwtAuthenticationToken auth) {
        return claimService.addClaim(claim, CurrentUser.from(auth));
    }

    // Un sinistre enrichi avec la garantie de sa police
    @GetMapping("/{id}/details")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ClaimDetailsResponse getClaimDetails(@PathVariable Long id, JwtAuthenticationToken auth) {
        return claimService.retrieveClaimDetails(id, CurrentUser.from(auth));
    }

    // Pré-sinistre ouvert par une alerte : le propriétaire le confirme (PRE_OPENED -> DECLARED)
    @PatchMapping("/{id}/confirm")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public Claim confirmPreClaim(@PathVariable Long id, JwtAuthenticationToken auth) {
        return claimService.confirmPreClaim(id, CurrentUser.from(auth));
    }

    // ... ou l'écarte (PRE_OPENED -> DISMISSED) : publie claim.preclaim.dismissed vers MS5
    @PatchMapping("/{id}/dismiss")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public Claim dismissPreClaim(@PathVariable Long id, JwtAuthenticationToken auth) {
        return claimService.dismissPreClaim(id, CurrentUser.from(auth));
    }

    // ------------------------------ ADMIN uniquement ------------------------------

    // Paiement simulé (ACCEPTED -> PAID) : publie claim.settled vers MS5
    @PatchMapping("/{id}/pay")
    @PreAuthorize("hasRole('ADMIN')")
    public Claim payClaim(@PathVariable Long id) {
        return claimService.payClaim(id);
    }

    @GetMapping("/proprietaire/{proprietaireId}")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Claim> getClaimsByProprietaire(@PathVariable Long proprietaireId) {
        return claimService.retrieveClaimsByProprietaire(proprietaireId);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public Claim updateClaim(@PathVariable Long id, @Valid @RequestBody Claim claim) {
        return claimService.updateClaim(id, claim);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteClaim(@PathVariable Long id) {
        claimService.removeClaim(id);
    }

    // S6 : garantie d'une police, lue chez policy-service
    @GetMapping("/policies/{policyId}/coverage")
    @PreAuthorize("hasRole('ADMIN')")
    public CoverageDto getPolicyCoverage(@PathVariable Long policyId) {
        return claimService.retrievePolicyCoverage(policyId);
    }

    // S7 : polices actives d'une zone, lues chez policy-service
    @GetMapping("/policies")
    @PreAuthorize("hasRole('ADMIN')")
    public List<PolicyDto> getActivePolicies(@RequestParam String zoneId) {
        return claimService.retrieveActivePolicies(zoneId);
    }

    // Lancer tout de suite la revérification des sinistres PENDING_CHECK
    @PostMapping("/pending-check")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, Integer> recheckPendingClaims() {
        return Map.of("updatedClaims", claimService.recheckPendingClaims());
    }
}