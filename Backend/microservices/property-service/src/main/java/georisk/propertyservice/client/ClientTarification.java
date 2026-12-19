package georisk.propertyservice.client;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;

// name = nom du service dans Eureka (vérifie l'orthographe dans le dashboard Eureka)
@FeignClient(name = "PRICING-SERVICE")
public interface ClientTarification {

    @PostMapping("/internal/quotes")
    DevisDto demanderDevis(@RequestBody DemandeDevisDto demande);
}