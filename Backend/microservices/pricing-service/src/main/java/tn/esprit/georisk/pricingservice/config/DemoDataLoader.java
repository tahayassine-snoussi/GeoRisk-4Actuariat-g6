package tn.esprit.georisk.pricingservice.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import tn.esprit.georisk.pricingservice.domain.entities.Quote;
import tn.esprit.georisk.pricingservice.domain.entities.ZoneRiskCache;
import tn.esprit.georisk.pricingservice.domain.enums.QuoteStatus;
import tn.esprit.georisk.pricingservice.repository.QuoteRepository;
import tn.esprit.georisk.pricingservice.repository.ZoneRiskCacheRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/** Remplit la base H2 au démarrage, seulement si elle est vide. */
@Slf4j
@Component
@RequiredArgsConstructor
public class DemoDataLoader implements CommandLineRunner {

    private final ZoneRiskCacheRepository zoneRepository;
    private final QuoteRepository quoteRepository;

    @Override
    public void run(String... args) {
        if (zoneRepository.count() > 0) {
            return;
        }
        // Mêmes identifiants et scores que les zones de démo de MS5 (risk-engine)
        zone("Z01", 64);   // Tunis Centre
        zone("Z02", 52);   // Ariana
        zone("Z03", 68);   // Ben Arous
        zone("Z04", 58);   // Manouba
        zone("Z05", 53);   // Nabeul
        zone("Z06", 49);   // Sousse
        zone("Z07", 46);   // Sfax
        zone("Z08", 50);   // Bizerte
        zone("Z09", 52);   // Gabès
        zone("Z10", 44);   // Jendouba

        log.info("Données de démo chargées : {} zones (sans devis)", zoneRepository.count());
    }

    private ZoneRiskCache zone(String id, int score) {
        return zoneRepository.save(new ZoneRiskCache(id, score, LocalDateTime.now()));
    }

}