package tn.esprit.policyservice.web.controller;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.policyservice.service.interfaces.IPolicyService;
import tn.esprit.policyservice.web.dto.PolicyPatchRequest;
import tn.esprit.policyservice.web.dto.PolicyProposalRequest;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.Map;

@RestController
@RequestMapping("/api/policies")
public class PolicyRestController {

    private final IPolicyService service;

    @Value("${server.port}")
    private String port;

    public PolicyRestController(IPolicyService service) {
        this.service = service;
    }

    @PostMapping("/proposals")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ResponseEntity<PolicyResponse> createProposal(@Valid @RequestBody PolicyProposalRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.createProposal(request));
    }

    @PatchMapping("/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public PolicyResponse patch(@PathVariable @Positive(message = "id doit être positif") Long id,
                                @Valid @RequestBody PolicyPatchRequest request) {
        return service.patch(id, request);
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public PolicyResponse get(@PathVariable @Positive(message = "id doit être positif") Long id) {
        return service.findById(id);
    }

    // Démonstration du load balancing : indique quelle instance a répondu
    @GetMapping("/instance-info")
    public ResponseEntity<Map<String, String>> instanceInfo() {
        return ResponseEntity.ok()
                .header("X-Served-By", port)
                .body(Map.of("service", "policy-service", "port", port));
    }
}