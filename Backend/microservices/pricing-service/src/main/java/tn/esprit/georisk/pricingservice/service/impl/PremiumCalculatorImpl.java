package tn.esprit.georisk.pricingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.georisk.pricingservice.config.PricingProperties;
import tn.esprit.georisk.pricingservice.service.interfaces.IPremiumCalculator;
import java.util.TreeSet;
import java.math.BigDecimal;
import java.math.RoundingMode;

/**
 * Formule du dossier :
 * PP = V x t x C_zone x C_type x C_etage x C_age x C_franchise
 * PA = PP x (1 + frais) x (1 + marge) x (1 + taxe)
 */
@Service
@RequiredArgsConstructor
public class PremiumCalculatorImpl implements IPremiumCalculator {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private final PricingProperties p;

    @Override
    public void verifier(BigDecimal valeur, String type, BigDecimal franchise) {
        coefType(type);                    // 400 si type inconnu
        coefFranchise(franchise, valeur);  // 400 si franchise hors barème ou > 5 %
    }

    @Override
    public Premium calculerPrime(BigDecimal valeur, int zoneScore, String type,
                                 Integer etage, Integer anneeConstruction, BigDecimal franchise) {
        BigDecimal pure = valeur
                .multiply(p.getBaseRate())
                .multiply(coefZone(zoneScore))
                .multiply(coefType(type))
                .multiply(coefEtage(etage))
                .multiply(coefAge(anneeConstruction))
                .multiply(coefFranchise(franchise, valeur))
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal annual = pure
                .multiply(BigDecimal.ONE.add(p.getFees()))
                .multiply(BigDecimal.ONE.add(p.getMargin()))
                .multiply(BigDecimal.ONE.add(p.getTax()))
                .setScale(2, RoundingMode.HALF_UP);

        return new Premium(pure, annual);
    }

    /** 0,8 + 1,7 x score/100 : de 0,8 (score 0) à 2,5 (score 100). */
    private BigDecimal coefZone(int score) {
        return p.getZoneMin().add(p.getZoneRange().multiply(BigDecimal.valueOf(score)).divide(HUNDRED));
    }

    private BigDecimal coefType(String type) {
        BigDecimal c = type == null ? null : p.getTypeCoef().get(type.toUpperCase());
        if (c == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Type de logement inconnu : " + type + " (attendu : " + p.getTypeCoef().keySet() + ")");
        }
        return c;
    }

    /** Rez-de-chaussée (0, ou non renseigné pour une maison) : 1,20 ; 1er étage ou plus : 0,70. */
    private BigDecimal coefEtage(Integer etage) {
        return (etage == null || etage <= 0) ? p.getGroundFloorCoef() : p.getUpperFloorCoef();
    }

    /** Avant 1980 : 1,15 ; 1980 à 2009 : 1,00 ; depuis 2010 : 0,90 ; inconnue : 1,00. */
    private BigDecimal coefAge(Integer annee) {
        if (annee == null) return p.getStandardBuildingCoef();
        if (annee < 1980) return p.getOldBuildingCoef();
        if (annee < 2010) return p.getStandardBuildingCoef();
        return p.getRecentBuildingCoef();
    }
    /** C_franchise : seuls les paliers du barème sont acceptés, et franchise <= 5 % de la valeur assurée. */
    private BigDecimal coefFranchise(BigDecimal franchise, BigDecimal valeur) {
        BigDecimal coef = null;
        try {
            coef = p.getDeductibleCoef().get(franchise.stripTrailingZeros().intValueExact());   // 2000.00 -> 2000
        } catch (ArithmeticException e) {
            // franchise avec des centimes : pas un palier
        }
        if (coef == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Franchise " + franchise + " TND non proposée (paliers : " + new TreeSet<>(p.getDeductibleCoef().keySet()) + ")");
        }
        BigDecimal max = valeur.multiply(p.getMaxDeductibleRate());
        if (franchise.compareTo(max) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La franchise (" + franchise + " TND) dépasse 5 % de la valeur assurée (" + max.stripTrailingZeros().toPlainString() + " TND)");
        }
        return coef;
    }
}