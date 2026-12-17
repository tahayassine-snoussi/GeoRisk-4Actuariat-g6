package georisk.propertyservice.service.impl;

import georisk.propertyservice.client.RiskEngineClient;
import georisk.propertyservice.client.ZoneDto;
import georisk.propertyservice.service.interfaces.IZoneService;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.Comparator;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class ZoneServiceImpl implements IZoneService {

    private static final double COVERAGE_RADIUS_KM = 30;

    private final RiskEngineClient riskEngineClient;

    @Override
    public List<ZoneDto> findAll() {
        return riskEngineClient.findAll();
    }

    @Override
    public ZoneDto findById(String id) {
        return riskEngineClient.findById(id);
    }

    @Override
    public Optional<ZoneDto> locate(double lat, double lon) {
        return riskEngineClient.findAll().stream()
                .min(Comparator.comparingDouble(z -> distanceKm(lat, lon, z.centerLat(), z.centerLon())))
                .filter(z -> distanceKm(lat, lon, z.centerLat(), z.centerLon()) <= COVERAGE_RADIUS_KM);
    }

    private static double distanceKm(double lat1, double lon1, double lat2, double lon2) {
        double rad = Math.PI / 180;
        double dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
        double a = Math.pow(Math.sin(dLat / 2), 2)
                + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.pow(Math.sin(dLon / 2), 2);
        return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    }
}