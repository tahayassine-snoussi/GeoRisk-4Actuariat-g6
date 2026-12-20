package tn.esprit.georisk.pricingservice.service.interfaces;

import tn.esprit.georisk.pricingservice.domain.entities.ZoneRiskCache;

import java.util.List;

public interface IZoneRiskCacheService {
    List<ZoneRiskCache> getAll();
    ZoneRiskCache getById(String zoneId);
    ZoneRiskCache create(ZoneRiskCache cache);
    ZoneRiskCache update(String zoneId, Integer score);
    void delete(String zoneId);

    /** risk.zone.updated (MS5) : crée la zone si elle est absente, sinon met son score à jour. */
    ZoneRiskCache upsertFromRiskEngine(String zoneId, Integer score);
}