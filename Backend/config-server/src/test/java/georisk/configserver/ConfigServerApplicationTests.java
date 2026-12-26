package georisk.configserver;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.cloud.config.environment.Environment;
import org.springframework.cloud.config.server.environment.EnvironmentRepository;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = "eureka.client.enabled=false")
class ConfigServerApplicationTests {

    @Autowired
    private EnvironmentRepository repository;

    @ParameterizedTest
    @ValueSource(strings = {"gateway", "property-service", "policy-service", "pricing-service",
            "claims-service", "risk-engine-service"})
    void chaqueServiceRecoitSonFichierEtLeFichierCommun(String service) {
        Environment env = repository.findOne(service, "default", null);

        assertThat(env.getPropertySources()).extracting(s -> s.getName())
                .anyMatch(n -> n.contains("/" + service + ".properties"))
                .anyMatch(n -> n.contains("/application.properties"));
    }

    @Test
    void leProfilDockerPasseAvantLeProfilParDefaut() {
        Environment env = repository.findOne("claims-service", "docker", null);

        assertThat(env.getPropertySources().get(0).getName()).contains("claims-service-docker.properties");
    }
}
