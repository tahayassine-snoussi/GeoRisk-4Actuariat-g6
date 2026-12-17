package tn.esprit.georisk.pricingservice.web.dto.internal;

import jakarta.validation.constraints.*;

import java.math.BigDecimal;

/** S2 : ce que MS1 envoie (mêmes noms de champs que chez Taha). */
public record DemandeDevisDto(
        @NotNull(message = "proprieteId est obligatoire") Long proprieteId,
        @NotBlank(message = "keycloakUserId est obligatoire") String keycloakUserId,
        @NotBlank(message = "zoneId est obligatoire") String zoneId,
        @NotBlank(message = "type est obligatoire") String type,
        Integer etage,
        @Min(value = 1800, message = "année de construction invalide")
        @Max(value = 2100, message = "année de construction invalide") Integer anneeConstruction,
        @NotNull(message = "valeur est obligatoire")
        @DecimalMin(value = "20000", message = "la valeur assurée doit être d'au moins 20 000 TND")
        @DecimalMax(value = "2000000", message = "la valeur assurée ne peut pas dépasser 2 000 000 TND")
        BigDecimal valeur,
        @Positive(message = "la franchise doit être positive") BigDecimal franchise   // null = standard
) {}