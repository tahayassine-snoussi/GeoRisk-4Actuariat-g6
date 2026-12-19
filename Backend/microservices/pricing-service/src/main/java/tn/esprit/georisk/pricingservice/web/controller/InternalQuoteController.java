package tn.esprit.georisk.pricingservice.web.controller;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;
import tn.esprit.georisk.pricingservice.web.dto.internal.DemandeDevisDto;
import tn.esprit.georisk.pricingservice.web.dto.internal.DevisDto;
import tn.esprit.georisk.pricingservice.web.dto.internal.RepriceRequest;

/** Routes entre services (jamais exposées par la gateway). S2 : MS1 -> MS3 ; S5 : MS2 -> MS3. */
@RestController
@RequestMapping("/internal/quotes")
@RequiredArgsConstructor
public class InternalQuoteController {

    private final IQuoteService quoteService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DevisDto demanderDevis(@Valid @RequestBody DemandeDevisDto demande) {
        return DevisDto.from(quoteService.createFromDemande(demande));
    }

    @GetMapping("/{id}")
    public DevisDto getById(@PathVariable Long id) {
        return DevisDto.from(quoteService.getById(id));   // 404 si absent
    }
    @PostMapping("/{id}/reprice")
    public DevisDto reprice(@PathVariable Long id, @Valid @RequestBody RepriceRequest request) {
        return DevisDto.from(quoteService.reprice(id, request.franchise()));   // 200, 400, 404, 409
    }
}