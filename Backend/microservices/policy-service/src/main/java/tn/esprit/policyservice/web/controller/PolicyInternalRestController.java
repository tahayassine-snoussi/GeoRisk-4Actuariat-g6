package tn.esprit.policyservice.web.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tn.esprit.policyservice.domain.enums.PolicyStatus;
import tn.esprit.policyservice.service.interfaces.IPolicyService;
import tn.esprit.policyservice.web.dto.CoverageResponse;
import tn.esprit.policyservice.web.dto.PolicyResponse;

import java.util.List;

@RestController
@RequestMapping("/internal/policies")
public class PolicyInternalRestController {

    private final IPolicyService service;

    public PolicyInternalRestController(IPolicyService service) {
        this.service = service;
    }

    @GetMapping("/{id}/coverage")
    public CoverageResponse coverage(@PathVariable Long id) {
        return service.getCoverage(id);
    }

    @GetMapping
    public List<PolicyResponse> list(@RequestParam String zoneId,
                                     @RequestParam(defaultValue = "ACTIVE") PolicyStatus status) {
        return service.findByZoneAndStatus(zoneId, status);
    }
}