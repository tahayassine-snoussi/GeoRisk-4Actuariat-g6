package tn.esprit.georisk.pricingservice.service.impl;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cloud.client.circuitbreaker.CircuitBreakerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.georisk.pricingservice.client.RiskEngineClient;
import tn.esprit.georisk.pricingservice.client.dto.ZoneScoreResponse;
import tn.esprit.georisk.pricingservice.domain.entities.ZoneRiskCache;
import tn.esprit.georisk.pricingservice.repository.ZoneRiskCacheRepository;
import tn.esprit.georisk.pricingservice.service.interfaces.IZoneScoreProvider;

import java.time.LocalDateTime;

@Slf4j
@Service
@RequiredArgsConstructor
public class ZoneScoreProviderImpl implements IZoneScoreProvider {

    private final RiskEngineClient riskEngineClient;
    private final ZoneRiskCacheRepository cacheRepository;
    private final CircuitBreakerFactory<?, ?> circuitBreakerFactory;

    @Override
    public ZoneRiskCache currentZone(String zoneId) {
        return circuitBreakerFactory.create("riskEngine")
                .run(() -> fetchAndCache(zoneId),          // appel normal à MS5
                        error -> fromCache(zoneId, error));    // repli si MS5 échoue
    }

    /** Appel synchrone à MS5, puis mise à jour du cache local. */
    private ZoneRiskCache fetchAndCache(String zoneId) {
        ZoneScoreResponse fresh = riskEngineClient.getZoneScore(zoneId);
        ZoneRiskCache cache = cacheRepository.findById(zoneId).orElseGet(ZoneRiskCache::new);
        cache.setZoneId(fresh.zoneId());
        cache.setScore(fresh.score());
        cache.setUpdatedAt(LocalDateTime.now());
        log.info("Score de la zone {} reçu de MS5 : {}", zoneId, fresh.score());
        return cacheRepository.save(cache);
    }

    /** Repli : MS5 en panne -> dernier score connu ; zone inconnue de MS5 -> 404. */
    private ZoneRiskCache fromCache(String zoneId, Throwable error) {
        if (isNotFound(error)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "La zone " + zoneId + " n'existe pas dans le moteur de risque (MS5)");
        }
        log.warn("MS5 indisponible ({}) : score de la zone {} lu dans le cache", error.toString(), zoneId);
        return cacheRepository.findById(zoneId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                        "Moteur de risque indisponible et aucun score en cache pour la zone " + zoneId));
    }

    private boolean isNotFound(Throwable error) {
        for (Throwable t = error; t != null; t = t.getCause()) {
            if (t instanceof FeignException.NotFound) return true;
        }
        return false;
    }
}