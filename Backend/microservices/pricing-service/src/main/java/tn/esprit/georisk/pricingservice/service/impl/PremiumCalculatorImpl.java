package tn.esprit.georisk.pricingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.georisk.pricingservice.config.PricingProperties;
import tn.esprit.georisk.pricingservice.service.interfaces.IPremiumCalculator;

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
    public Premium calculerPrime(BigDecimal valeur, int zoneScore, String type,
                                 Integer etage, Integer anneeConstruction) {
        BigDecimal pure = valeur
                .multiply(p.baseRate())
                .multiply(coefZone(zoneScore))
                .multiply(coefType(type))
                .multiply(coefEtage(etage))
                .multiply(coefAge(anneeConstruction))
                .multiply(p.deductibleCoef())          // TODO(dossier) : C_franchise selon la franchise choisie
                .setScale(2, RoundingMode.HALF_UP);

        BigDecimal annual = pure
                .multiply(BigDecimal.ONE.add(p.fees()))
                .multiply(BigDecimal.ONE.add(p.margin()))
                .multiply(BigDecimal.ONE.add(p.tax()))
                .setScale(2, RoundingMode.HALF_UP);

        return new Premium(pure, annual);
    }

    /** 0,8 + 1,7 x score/100 : de 0,8 (score 0) à 2,5 (score 100). */
    private BigDecimal coefZone(int score) {
        return p.zoneMin().add(p.zoneRange().multiply(BigDecimal.valueOf(score)).divide(HUNDRED));
    }

    private BigDecimal coefType(String type) {
        BigDecimal c = type == null ? null : p.typeCoef().get(type.toUpperCase());
        if (c == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Type de logement inconnu : " + type + " (attendu : " + p.typeCoef().keySet() + ")");
        }
        return c;
    }

    /** Rez-de-chaussée (0, ou non renseigné pour une maison) : 1,20 ; 1er étage ou plus : 0,70. */
    private BigDecimal coefEtage(Integer etage) {
        return (etage == null || etage <= 0) ? p.groundFloorCoef() : p.upperFloorCoef();
    }

    /** Avant 1980 : 1,15 ; 1980 à 2009 : 1,00 ; depuis 2010 : 0,90 ; inconnue : 1,00. */
    private BigDecimal coefAge(Integer annee) {
        if (annee == null) return p.standardBuildingCoef();
        if (annee < 1980) return p.oldBuildingCoef();
        if (annee < 2010) return p.standardBuildingCoef();
        return p.recentBuildingCoef();
    }
}