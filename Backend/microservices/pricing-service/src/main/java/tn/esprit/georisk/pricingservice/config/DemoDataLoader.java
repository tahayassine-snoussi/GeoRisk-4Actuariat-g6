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

        ZoneRiskCache ariana = zone("TN-ARIANA-01", 80);   // zone inondable
        ZoneRiskCache lac    = zone("TN-TUNIS-LAC", 35);
        ZoneRiskCache menzah = zone("TN-MENZAH-06", 10);   // zone peu exposée

        quote(1L, ariana, "300000", "1000", "777.60", "1016.17", QuoteStatus.VALID);
        quote(2L, lac,    "200000", "1000", "279.00", "364.60",  QuoteStatus.VALID);
        quote(3L, ariana, "150000", "2000", "349.92", "457.28",  QuoteStatus.ACCEPTED);

        log.info("Données de démo chargées : {} zones, {} devis",
                zoneRepository.count(), quoteRepository.count());
    }

    private ZoneRiskCache zone(String id, int score) {
        return zoneRepository.save(new ZoneRiskCache(id, score, LocalDateTime.now()));
    }

    private void quote(Long proprieteId, ZoneRiskCache zone, String value, String deductible,
                       String pure, String annual, QuoteStatus status) {
        Quote q = new Quote();
        q.setProprieteId(proprieteId);
        q.setZone(zone);
        q.setZoneScore(zone.getScore());
        q.setInsuredValue(new BigDecimal(value));
        q.setDeductible(new BigDecimal(deductible));
        q.setPurePremium(new BigDecimal(pure));
        q.setAnnualPremium(new BigDecimal(annual));
        q.setStatus(status);
        q.setValidUntil(LocalDate.now().plusDays(30));
        quoteRepository.save(q);
    }
}