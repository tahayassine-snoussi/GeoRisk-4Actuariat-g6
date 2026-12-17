package tn.esprit.georisk.pricingservice.domain.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import tn.esprit.georisk.pricingservice.domain.enums.QuoteStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;
import java.math.BigDecimal;
import java.time.LocalDate;

/**
 * Devis calculé pour une propriété de MS1.
 * proprieteId et zoneId sont de simples identifiants : pas de clé étrangère entre services.
 * zoneScore est une copie du score utilisé, pour que le prix ne change pas si le score évolue.
 */
@Entity
@Table(name = "quote")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class Quote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @NotNull(message = "proprieteId est obligatoire")
    @Column(nullable = false)
    private Long proprieteId;

    private String keycloakUserId;      // propriétaire (sub du token), envoyé par MS1
    private String type;                // APPARTEMENT, MAISON, VILLA
    private Integer etage;
    private Integer anneeConstruction;

    @NotNull(message = "la zone est obligatoire")
    @ManyToOne(optional = false)              // plusieurs devis -> une zone
    @JoinColumn(name = "zone_id", nullable = false)
    private ZoneRiskCache zone;

    @NotNull(message = "insuredValue est obligatoire")
    @DecimalMin(value = "20000", message = "la valeur assurée doit être d'au moins 20 000 TND")
    @DecimalMax(value = "2000000", message = "la valeur assurée ne peut pas dépasser 2 000 000 TND")
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal insuredValue;    // valeur assurée (TND)

    @NotNull(message = "deductible est obligatoire")
    @Positive(message = "la franchise doit être positive")
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal deductible;      // franchise (TND)

    @Column(nullable = false)
    private int zoneScore;              // score copié au moment du calcul

    @NotNull(message = "purePremium est obligatoire")
    @PositiveOrZero(message = "la prime pure ne peut pas être négative")
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal purePremium;     // prime pure

    @NotNull(message = "annualPremium est obligatoire")
    @PositiveOrZero(message = "la prime annuelle ne peut pas être négative")
    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal annualPremium;   // prime annuelle (avec frais, marge, taxe)

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private QuoteStatus status;

    private LocalDate validUntil;       // date de création + 30 jours
}