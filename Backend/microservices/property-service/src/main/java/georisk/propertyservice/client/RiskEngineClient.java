package georisk.propertyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import java.util.List;

// name = nom du service dans Eureka
@FeignClient(name = "RISK-ENGINE-SERVICE")
public interface RiskEngineClient {

    // chemins exacts du service de risque (MS5)
    @GetMapping("/zones")
    List<ZoneDto> findAll();

    @GetMapping("/zones/{id}")
    ZoneDto findById(@PathVariable("id") String id);
}