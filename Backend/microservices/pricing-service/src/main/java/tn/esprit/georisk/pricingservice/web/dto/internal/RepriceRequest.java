package tn.esprit.georisk.pricingservice.web.dto.internal;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;

import java.math.BigDecimal;

/** S5 : nouvelle franchise choisie par le propriétaire (envoyée par MS2). */
public record RepriceRequest(
        @NotNull(message = "franchise est obligatoire")
        @Positive(message = "la franchise doit être positive")
        BigDecimal franchise
) {}