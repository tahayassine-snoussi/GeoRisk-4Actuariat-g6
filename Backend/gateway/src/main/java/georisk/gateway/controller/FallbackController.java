package georisk.gateway.controller;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
public class FallbackController {

    private static final Map<String, String> SERVICES = Map.of(
            "property", "Property",
            "pricing", "Pricing",
            "claims", "Claims",
            "risk", "Risk Engine",
            "policy", "Policy"
    );

    // @RequestMapping (et pas @GetMapping) pour couvrir aussi POST, PUT, PATCH, DELETE
    @RequestMapping("/fallback/{service}")
    public ResponseEntity<Map<String, Object>> fallback(@PathVariable String service) {
        String nom = SERVICES.getOrDefault(service, service);
        return ResponseEntity.ok(Map.of(
                "message", "Service " + nom + " temporairement indisponible",
                "service", service,
                "degraded", true,
                "timestamp", Instant.now().toString()));
    }
}