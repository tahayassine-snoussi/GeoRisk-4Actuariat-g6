package tn.esprit.georisk.pricingservice.client.dto;

import com.fasterxml.jackson.annotation.JsonProperty;

/** Réponse de MS5 à GET /zones/{id}/score : { "zone_id": "Z07", "score": 46 }. */
public record ZoneScoreResponse(
        @JsonProperty("zone_id") String zoneId,   // MS5 (Python) écrit zone_id avec un tiret bas
        Integer score
) {}