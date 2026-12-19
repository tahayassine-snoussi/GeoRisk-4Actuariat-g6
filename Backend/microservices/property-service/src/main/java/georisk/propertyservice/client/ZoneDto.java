package georisk.propertyservice.client;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonProperty;

@JsonIgnoreProperties(ignoreUnknown = true)
public record ZoneDto(
        String id,
        String name,
        @JsonProperty("center_lat") double centerLat,
        @JsonProperty("center_lon") double centerLon,
        @JsonProperty("altitude_m") double altitudeM,
        @JsonProperty("zone_score") Integer zoneScore) {}