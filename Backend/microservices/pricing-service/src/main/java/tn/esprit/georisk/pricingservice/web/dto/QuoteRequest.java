package tn.esprit.georisk.pricingservice.web.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

import java.math.BigDecimal;

/**
 * Ce que le client envoie pour créer ou modifier un devis.
 * Le serveur décide seul de id, status, validUntil et zoneScore.
 */
public record QuoteRequest(

        @NotNull(message = "proprieteId est obligatoire")
        Long proprieteId,

        @NotBlank(message = "zoneId est obligatoire")
        String zoneId,

        @NotNull(message = "insuredValue est obligatoire")
        @DecimalMin(value = "20000", message = "la valeur assurée doit être d'au moins 20 000 TND")
        @DecimalMax(value = "2000000", message = "la valeur assurée ne peut pas dépasser 2 000 000 TND")
        BigDecimal insuredValue,

        @NotNull(message = "deductible est obligatoire")
        @Positive(message = "la franchise doit être positive")
        BigDecimal deductible,

        @NotNull(message = "purePremium est obligatoire")
        @PositiveOrZero(message = "la prime pure ne peut pas être négative")
        BigDecimal purePremium,

        @NotNull(message = "annualPremium est obligatoire")
        @PositiveOrZero(message = "la prime annuelle ne peut pas être négative")
        BigDecimal annualPremium
) {
}