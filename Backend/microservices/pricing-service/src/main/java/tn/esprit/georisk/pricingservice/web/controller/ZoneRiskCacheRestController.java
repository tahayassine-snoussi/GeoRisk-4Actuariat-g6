package tn.esprit.georisk.pricingservice.web.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.georisk.pricingservice.domain.entities.ZoneRiskCache;
import tn.esprit.georisk.pricingservice.service.interfaces.IZoneRiskCacheService;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import java.util.List;

/** Cache des scores de zone : lecture CLIENT ou ADMIN, écriture ADMIN uniquement. */
@RestController
@RequestMapping("/api/zone-scores")
@RequiredArgsConstructor
public class ZoneRiskCacheRestController {

    private final IZoneRiskCacheService service;

    @GetMapping
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public List<ZoneRiskCache> getAll() {
        return service.getAll();
    }

    @GetMapping("/{zoneId}")
    @PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
    public ZoneRiskCache getById(@PathVariable String zoneId) {
        return service.getById(zoneId);
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public ZoneRiskCache create(@Valid @RequestBody ZoneRiskCache cache) {
        return service.create(cache);
    }

    @PutMapping("/{zoneId}")
    @PreAuthorize("hasRole('ADMIN')")
    public ZoneRiskCache update(@PathVariable String zoneId, @RequestBody ZoneRiskCache cache) {
        return service.update(zoneId, cache.getScore());
    }

    @DeleteMapping("/{zoneId}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String zoneId) {
        service.delete(zoneId);
    }
}