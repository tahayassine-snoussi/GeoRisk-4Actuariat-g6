package tn.esprit.georisk.pricingservice.health;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;
import tn.esprit.georisk.pricingservice.domain.enums.QuoteStatus;
import tn.esprit.georisk.pricingservice.repository.QuoteRepository;
import tn.esprit.georisk.pricingservice.repository.ZoneRiskCacheRepository;

/** Affiche l'état du cache des scores dans /actuator/health, sous le nom "zoneCache". */
@Component("zoneCache")
@RequiredArgsConstructor
public class ZoneCacheHealthIndicator implements HealthIndicator {

    private final ZoneRiskCacheRepository zoneRepository;
    private final QuoteRepository quoteRepository;

    @Override
    public Health health() {
        long zones = zoneRepository.count();
        Health.Builder builder = Health.up()
                .withDetail("zonesEnCache", zones)
                .withDetail("devisValides", quoteRepository.countByStatus(QuoteStatus.VALID))
                .withDetail("devisAcceptes", quoteRepository.countByStatus(QuoteStatus.ACCEPTED));
        if (zones == 0) {
            builder.withDetail("avertissement",
                    "Aucun score en cache : impossible de créer un devis tant qu'une zone n'est pas ajoutée");
        }
        return builder.build();
    }
}