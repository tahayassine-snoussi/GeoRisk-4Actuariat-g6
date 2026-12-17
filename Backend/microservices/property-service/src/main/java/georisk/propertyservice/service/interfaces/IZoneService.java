package georisk.propertyservice.service.interfaces;

import georisk.propertyservice.client.ZoneDto;
import java.util.List;
import java.util.Optional;

public interface IZoneService {
    List<ZoneDto> findAll();
    ZoneDto findById(String id);
    /** Zone couvrant ce point (rayon 30 km), vide si hors couverture. */
    Optional<ZoneDto> locate(double lat, double lon);
}