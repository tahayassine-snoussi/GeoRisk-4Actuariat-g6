package tn.esprit.georisk.pricingservice.service.interfaces;

import tn.esprit.georisk.pricingservice.domain.entities.ZoneRiskCache;

public interface IZoneScoreProvider {
    /** Score à jour depuis MS5, ou dernier score connu (cache) si MS5 est indisponible. */
    ZoneRiskCache currentZone(String zoneId);
}