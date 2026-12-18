package tn.esprit.georisk.pricingservice.service.interfaces;

import java.math.BigDecimal;

public interface IPremiumCalculator {

    /** Prime pure et prime annuelle (commerciale), en TND. */
    record Premium(BigDecimal pure, BigDecimal annual) {}

    /** Vérifie le type et la franchise : 400 si invalide (appelé avant de joindre MS5). */
    void verifier(BigDecimal valeur, String type, BigDecimal franchise);

    Premium calculerPrime(BigDecimal valeur, int zoneScore, String type,
                          Integer etage, Integer anneeConstruction, BigDecimal franchise);}