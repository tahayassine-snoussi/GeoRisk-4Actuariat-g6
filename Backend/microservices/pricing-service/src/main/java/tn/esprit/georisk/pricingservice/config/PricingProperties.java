package tn.esprit.georisk.pricingservice.config;

import lombok.Getter;
import lombok.Setter;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.math.BigDecimal;
import java.util.Map;

/**
 * Paramètres du produit (taux, chargements, coefficients), fournis par le Config Server (pricing-service.properties).
 * Classe avec setters et non record : POST /actuator/refresh relit les valeurs sans redémarrer, un record est figé.
 */
@Getter
@Setter
@ConfigurationProperties(prefix = "pricing")
public class PricingProperties {
    private BigDecimal baseRate;
    private BigDecimal fees;
    private BigDecimal margin;
    private BigDecimal tax;
    private BigDecimal zoneMin;
    private BigDecimal zoneRange;
    private Map<String, BigDecimal> typeCoef;
    private BigDecimal groundFloorCoef;
    private BigDecimal upperFloorCoef;
    private BigDecimal oldBuildingCoef;
    private BigDecimal standardBuildingCoef;
    private BigDecimal recentBuildingCoef;
    private BigDecimal standardDeductible;
    private Map<Integer, BigDecimal> deductibleCoef;   // palier de franchise (TND) -> C_franchise
    private BigDecimal maxDeductibleRate;              // franchise <= 5 % de la valeur assurée
}
