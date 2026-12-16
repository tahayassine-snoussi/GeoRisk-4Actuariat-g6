package tn.esprit.georisk.pricingservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import tn.esprit.georisk.pricingservice.client.dto.ZoneScoreResponse;

/** Client Feign vers MS5, trouvé via Eureka sous le nom risk-engine-service. */
@FeignClient(name = "risk-engine-service")
public interface RiskEngineClient {

    @GetMapping("/zones/{zoneId}/score")
    ZoneScoreResponse getZoneScore(@PathVariable("zoneId") String zoneId);
}