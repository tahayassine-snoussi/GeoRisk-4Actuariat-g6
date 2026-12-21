package tn.esprit.georisk.pricingservice.web.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

/**
 * Ce que le client envoie pour créer (POST) ou modifier (PUT) un devis.
 * La prime est calculée par MS3 ; le propriétaire vient du jeton.
 * Le serveur décide seul de id, status, validUntil, zoneScore et des primes.
 */
public record QuoteRequest(

        @NotNull(message = "proprieteId est obligatoire")
        Long proprieteId,

        @NotBlank(message = "zoneId est obligatoire")
        String zoneId,

        @NotBlank(message = "type est obligatoire")
        String type,                                   // APPARTEMENT, MAISON, VILLA

        @Min(value = 0, message = "l'étage ne peut pas être négatif")
        Integer etage,                                 // 0 ou absent = rez-de-chaussée

        @Min(value = 1800, message = "année de construction invalide")
        @Max(value = 2100, message = "année de construction invalide")
        Integer anneeConstruction,

        @NotNull(message = "insuredValue est obligatoire")
        @DecimalMin(value = "20000", message = "la valeur assurée doit être d'au moins 20 000 TND")
        @DecimalMax(value = "2000000", message = "la valeur assurée ne peut pas dépasser 2 000 000 TND")
        BigDecimal insuredValue,

        @Positive(message = "la franchise doit être positive")
        BigDecimal deductible                          // absente = franchise standard (1000)
) {
}
