package georisk.propertyservice.web.controller;

import georisk.propertyservice.client.ZoneDto;
import georisk.propertyservice.service.interfaces.IZoneService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/proprietes/zones")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('CLIENT','ADMIN')")
public class ZoneController {

    private final IZoneService zoneService;

    @GetMapping
    public List<ZoneDto> getAll() {
        return zoneService.findAll();
    }

    @GetMapping("/{id}")
    public ZoneDto getById(@PathVariable String id) {
        return zoneService.findById(id);
    }

    @GetMapping("/locate")
    public ZoneDto locate(@RequestParam double lat, @RequestParam double lon) {
        return zoneService.locate(lat, lon)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Aucune zone couverte à cet emplacement"));
    }
}