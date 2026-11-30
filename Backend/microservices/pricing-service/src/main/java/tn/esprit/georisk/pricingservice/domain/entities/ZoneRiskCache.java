package tn.esprit.georisk.pricingservice.domain.entities;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDateTime;

/* Copie locale du score de risque d'une zone, fourni par MS5 (risk-engine).
Sert de repli quand MS5 est indisponible.
 */
@Entity
@Table(name = "zone_risk_cache")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class ZoneRiskCache {

    @Id
    @NotBlank(message = "zoneId est obligatoire")
    private String zoneId;          // identifiant de la zone chez MS5 : pas de génération automatique

    @Min(value = 0, message = "le score doit être entre 0 et 100")
    @Max(value = 100, message = "le score doit être entre 0 et 100")
    @Column(nullable = false)
    private int score;              // de 0 à 100

    private LocalDateTime updatedAt;
}