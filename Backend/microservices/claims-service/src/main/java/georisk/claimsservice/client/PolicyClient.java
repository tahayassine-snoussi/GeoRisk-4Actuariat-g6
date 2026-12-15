package georisk.claimsservice.client;

import georisk.claimsservice.web.dto.CoverageDto;
import georisk.claimsservice.web.dto.PolicyDto;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.List;

// name = nom du service dans Eureka (aucune URL ni port en dur)
@FeignClient(name = "policy-service")
public interface PolicyClient {

    // S6 : garantie d'une police (plafond, franchise, statut, période)
    @GetMapping("/internal/policies/{id}/coverage")
    CoverageDto getCoverage(@PathVariable("id") Long policyId);

    // S7 : polices d'une zone avec un statut donné
    @GetMapping("/internal/policies")
    List<PolicyDto> getPolicies(@RequestParam("zoneId") String zoneId,
                                @RequestParam("status") String status);
}