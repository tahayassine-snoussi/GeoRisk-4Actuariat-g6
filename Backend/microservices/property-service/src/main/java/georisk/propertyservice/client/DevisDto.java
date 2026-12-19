package georisk.propertyservice.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;

/** Réponse S2 (201) : seul id est indispensable à MS1. */
@JsonIgnoreProperties(ignoreUnknown = true)
public record DevisDto(
        Long id,
        Long proprieteId,
        String zoneId,
        Integer zoneScore,
        BigDecimal purePremium,
        BigDecimal annualPremium,
        String status,
        String validUntil) {}      // String : une différence de format de date ne casse pas le décodage