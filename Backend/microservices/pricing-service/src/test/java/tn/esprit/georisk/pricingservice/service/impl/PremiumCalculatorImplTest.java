package tn.esprit.georisk.pricingservice.service.impl;

import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.boot.context.properties.bind.Binder;
import org.springframework.boot.context.properties.source.ConfigurationPropertySources;
import org.springframework.core.env.PropertiesPropertySource;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.support.PropertiesLoaderUtils;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.georisk.pricingservice.config.PricingProperties;
import tn.esprit.georisk.pricingservice.service.interfaces.IPremiumCalculator.Premium;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Test unitaire de la formule (sans Spring, Keycloak, RabbitMQ ni MS5) :
 * PP = V x 0,001 x C_zone x C_type x C_etage x C_age x C_franchise ; PA = PP x 1,15 x 1,10 x 1,10.
 *
 * Les paramètres sont lus dans le vrai pricing-service.properties du Config Server : si quelqu'un change un coefficient,
 * ce test le signale.
 */
class PremiumCalculatorImplTest {

    private static PremiumCalculatorImpl calc;

    @BeforeAll
    static void loadRealParameters() throws Exception {
        var props = PropertiesLoaderUtils.loadProperties(new FileSystemResource(
                "../../config-server/src/main/resources/config-repo/pricing-service.properties"));
        var binder = new Binder(ConfigurationPropertySources.from(new PropertiesPropertySource("app", props)));
        calc = new PremiumCalculatorImpl(binder.bind("pricing", PricingProperties.class).get());
    }

    private static BigDecimal bd(String v) {
        return new BigDecimal(v);
    }

    /** Base de comparaison : maison, 1er étage (0,70), construite en 1995 (1,00), franchise 1 000 (1,00). */
    private static Premium base(String valeur, int score) {
        return calc.calculerPrime(bd(valeur), score, "MAISON", 1, 1995, bd("1000"));
    }

    // ---------------------------------------------------------------- exemples validés dans Swagger

    @Test
    @DisplayName("Exemple A1 (docs/tests_pricing_service.txt) : 606,24 / 843,58")
    void exempleA1() {
        Premium p = calc.calculerPrime(bd("300000"), 52, "MAISON", 0, 1995, bd("1000"));
        // 300 000 x 0,001 x 1,684 x 1,00 x 1,20 x 1,00 x 1,00 = 606,24 ; x 1,3915 = 843,58
        assertThat(p.pure()).isEqualByComparingTo("606.24");
        assertThat(p.annual()).isEqualByComparingTo("843.58");
    }

    @Test
    @DisplayName("Reprice avec franchise 2 000 : 557,74 / 776,10")
    void exempleReprice2000() {
        Premium p = calc.calculerPrime(bd("300000"), 52, "MAISON", 0, 1995, bd("2000"));
        assertThat(p.pure()).isEqualByComparingTo("557.74");
        assertThat(p.annual()).isEqualByComparingTo("776.10");
    }

    @Test
    @DisplayName("Primes arrondies au centime")
    void arrondiAuCentime() {
        Premium p = calc.calculerPrime(bd("123457"), 37, "VILLA", null, 1975, bd("500"));
        assertThat(p.pure().scale()).isEqualTo(2);
        assertThat(p.annual().scale()).isEqualTo(2);
    }

    // ---------------------------------------------------------------- coefficients

    @ParameterizedTest(name = "score {0} -> C_zone {1} -> PP {2}")
    @CsvSource({"0, 0.800, 560.00", "50, 1.650, 1155.00", "52, 1.684, 1178.80", "100, 2.500, 1750.00"})
    @DisplayName("C_zone = 0,8 + 1,7 x score/100")
    void coefZone(int score, String czone, String attendu) {
        // 1 000 000 x 0,001 x C_zone x 0,70
        assertThat(base("1000000", score).pure()).isEqualByComparingTo(attendu);
    }

    @ParameterizedTest(name = "{0} -> PP {1}")
    @CsvSource({"APPARTEMENT, 504.00", "MAISON, 560.00", "VILLA, 672.00", "villa, 672.00"})
    @DisplayName("C_type : appartement 0,90, maison 1,00, villa 1,20 (majuscules ou minuscules)")
    void coefType(String type, String attendu) {
        Premium p = calc.calculerPrime(bd("1000000"), 0, type, 1, 1995, bd("1000"));
        assertThat(p.pure()).isEqualByComparingTo(attendu);
    }

    @ParameterizedTest(name = "étage {0} -> PP {1}")
    @CsvSource(value = {"NULL, 960.00", "0, 960.00", "-1, 960.00", "1, 560.00", "7, 560.00"}, nullValues = "NULL")
    @DisplayName("C_étage : rez-de-chaussée (0 ou non renseigné) 1,20 ; 1er étage ou plus 0,70")
    void coefEtage(Integer etage, String attendu) {
        Premium p = calc.calculerPrime(bd("1000000"), 0, "MAISON", etage, 1995, bd("1000"));
        assertThat(p.pure()).isEqualByComparingTo(attendu);
    }

    @ParameterizedTest(name = "année {0} -> PP {1}")
    @CsvSource(value = {"1979, 644.00", "1980, 560.00", "2009, 560.00", "2010, 504.00", "NULL, 560.00"}, nullValues = "NULL")
    @DisplayName("C_âge : avant 1980 1,15 ; 1980-2009 1,00 ; depuis 2010 0,90 ; inconnue 1,00")
    void coefAge(Integer annee, String attendu) {
        Premium p = calc.calculerPrime(bd("1000000"), 0, "MAISON", 1, annee, bd("1000"));
        assertThat(p.pure()).isEqualByComparingTo(attendu);
    }

    @ParameterizedTest(name = "franchise {0} -> PP {1}")
    @CsvSource({"500, 616.00", "1000, 560.00", "2000, 515.20", "5000, 476.00", "2000.00, 515.20"})
    @DisplayName("C_franchise : 500 1,10 ; 1 000 1,00 ; 2 000 0,92 ; 5 000 0,85")
    void coefFranchise(String franchise, String attendu) {
        Premium p = calc.calculerPrime(bd("1000000"), 0, "MAISON", 1, 1995, bd(franchise));
        assertThat(p.pure()).isEqualByComparingTo(attendu);
    }

    // ---------------------------------------------------------------- refus (400)

    @ParameterizedTest(name = "franchise {0}")
    @CsvSource({"700", "1500.50", "10000"})
    @DisplayName("Franchise hors barème : 400")
    void franchiseHorsBareme(String franchise) {
        assertThatThrownBy(() -> calc.verifier(bd("300000"), "MAISON", bd(franchise)))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("non proposée");
    }

    @Test
    @DisplayName("Franchise > 5 % de la valeur assurée : 400 ; exactement 5 % : accepté")
    void franchisePlafonneeA5Pourcent() {
        assertThatThrownBy(() -> calc.verifier(bd("50000"), "MAISON", bd("5000")))       // max 2 500
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("dépasse 5 %");
        assertThatCode(() -> calc.verifier(bd("100000"), "MAISON", bd("5000")))          // pile 5 %
                .doesNotThrowAnyException();
    }

    @ParameterizedTest(name = "type {0}")
    @CsvSource(value = {"CHATEAU", "NULL"}, nullValues = "NULL")
    @DisplayName("Type de logement inconnu : 400")
    void typeInconnu(String type) {
        assertThatThrownBy(() -> calc.calculerPrime(bd("300000"), 52, type, 0, 1995, bd("1000")))
                .isInstanceOfSatisfying(ResponseStatusException.class,
                        e -> assertThat(e.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST))
                .hasMessageContaining("Type de logement inconnu");
    }
}
