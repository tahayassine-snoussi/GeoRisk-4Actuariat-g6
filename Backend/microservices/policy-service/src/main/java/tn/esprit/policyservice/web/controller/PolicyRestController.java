package tn.esprit.policyservice.web.controller;

import jakarta.validation.Valid;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.service.interfaces.IPolicyService;
import tn.esprit.policyservice.web.dto.PolicyPatchRequest;
import tn.esprit.policyservice.web.dto.PolicyProposalRequest;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/policies")
@Tag(name = "Polices", description = "Contrats d'assurance habitation (risque inondation)")
public class PolicyRestController {

    private final IPolicyService service;

    @Value("${server.port}")
    private String port;

    public PolicyRestController(IPolicyService service) {
        this.service = service;
    }

    @PostMapping("/proposals")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ResponseEntity<PolicyResponse> createProposal(@Valid @RequestBody PolicyProposalRequest request,
                                                         JwtAuthenticationToken auth) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createProposal(request, auth.getToken(), ownerFilter(auth) == null));
    }

    // Ajout hors slides : liste pour l'interface (« Mes polices », administration)
    @GetMapping
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    @Operation(summary = "Lister les polices",
            description = "Filtres optionnels proprietaireId, proprieteId, status, zoneId ; tri par id décroissant")
    public List<PolicyResponse> list(
            @RequestParam(required = false) @Positive(message = "proprietaireId doit être positif") Long proprietaireId,
            @RequestParam(required = false) @Positive(message = "proprieteId doit être positif") Long proprieteId,
            @RequestParam(required = false) PolicyStatus status,
            @RequestParam(required = false) @Size(max = 50, message = "zoneId ne doit pas dépasser 50 caractères") String zoneId,
            JwtAuthenticationToken auth) {
        return service.search(proprietaireId, proprieteId, status, zoneId, ownerFilter(auth));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public PolicyResponse patch(@PathVariable @Positive(message = "id doit être positif") Long id,
                                @Valid @RequestBody PolicyPatchRequest request) {
        return service.patch(id, request);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public PolicyResponse get(@PathVariable @Positive(message = "id doit être positif") Long id,
                              JwtAuthenticationToken auth) {
        return service.findById(id, ownerFilter(auth));
    }

    /**
     * ADMIN : null (aucun filtre, il voit tout). CLIENT : son identifiant Keycloak (claim sub),
     * pour ne lui montrer que ses propres polices.
     */
    private static String ownerFilter(JwtAuthenticationToken auth) {
        boolean admin = auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_ADMIN".equals(a.getAuthority()));
        return admin ? null : auth.getToken().getSubject();
    }

    // Démonstration du load balancing : indique quelle instance a répondu
    @GetMapping("/instance-info")
    public ResponseEntity<Map<String, String>> instanceInfo() {
        return ResponseEntity.ok()
                .header("X-Served-By", port)
                .body(Map.of("service", "policy-service", "port", port));
    }
}