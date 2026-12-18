package tn.esprit.georisk.pricingservice.web.dto.internal;

import tn.esprit.georisk.pricingservice.domain.entities.Quote;
import tn.esprit.georisk.pricingservice.domain.enums.QuoteStatus;

import java.math.BigDecimal;
import java.time.LocalDate;

/** S2 : ce que MS3 renvoie à MS1 (et à MS2 pour S5). */
public record DevisDto(
        Long id, Long proprieteId, String zoneId, int zoneScore,
        BigDecimal purePremium, BigDecimal annualPremium,
        QuoteStatus status, LocalDate validUntil, BigDecimal deductible
) {
    public static DevisDto from(Quote q) {
        return new DevisDto(q.getId(), q.getProprieteId(), q.getZone().getZoneId(), q.getZoneScore(),
                q.getPurePremium(), q.getAnnualPremium(), q.getStatus(), q.getValidUntil(), q.getDeductible());
    }
}