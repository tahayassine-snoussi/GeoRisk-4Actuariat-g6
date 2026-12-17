package tn.esprit.georisk.pricingservice.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.Map;

/** Paramètres du produit (taux, chargements, coefficients), lus dans application.properties. */
@ConfigurationProperties(prefix = "pricing")
public record PricingProperties(
        BigDecimal baseRate,
        BigDecimal fees,
        BigDecimal margin,
        BigDecimal tax,
        BigDecimal zoneMin,
        BigDecimal zoneRange,
        Map<String, BigDecimal> typeCoef,
        BigDecimal groundFloorCoef,
        BigDecimal upperFloorCoef,
        BigDecimal oldBuildingCoef,
        BigDecimal standardBuildingCoef,
        BigDecimal recentBuildingCoef,
        BigDecimal standardDeductible,
        BigDecimal deductibleCoef
) {}