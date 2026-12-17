package tn.esprit.georisk.pricingservice.service.interfaces;

import java.math.BigDecimal;

public interface IPremiumCalculator {

    /** Prime pure et prime annuelle (commerciale), en TND. */
    record Premium(BigDecimal pure, BigDecimal annual) {}

    Premium calculerPrime(BigDecimal valeur, int zoneScore, String type,
                          Integer etage, Integer anneeConstruction);
}