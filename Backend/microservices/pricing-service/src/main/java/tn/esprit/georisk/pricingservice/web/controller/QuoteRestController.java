package tn.esprit.georisk.pricingservice.web.controller;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import tn.esprit.georisk.pricingservice.domain.entities.Quote;
import tn.esprit.georisk.pricingservice.security.CurrentUser;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;
import jakarta.validation.Valid;
import tn.esprit.georisk.pricingservice.web.dto.QuoteRequest;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;

/** Devis : réservé aux rôles CLIENT et ADMIN (un CLIENT ne voit que ses devis, voir le service). */
@RestController
@RequestMapping("/api/quotes")
@PreAuthorize("hasAnyRole('CLIENT', 'ADMIN')")
@RequiredArgsConstructor
public class QuoteRestController {

    private final IQuoteService service;

    // GET /api/quotes  ou  GET /api/quotes?proprieteId=1  (CLIENT : seulement ses devis)
    @GetMapping
    public List<Quote> getAll(@RequestParam(required = false) Long proprieteId,
                              Authentication authentication) {
        CurrentUser user = CurrentUser.from(authentication);
        return proprieteId == null ? service.getAll(user) : service.getByPropriete(proprieteId, user);
    }

    @GetMapping("/{id}")
    public Quote getById(@PathVariable Long id, Authentication authentication) {
        return service.getById(id, CurrentUser.from(authentication));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Quote create(@Valid @RequestBody QuoteRequest request, Authentication authentication) {
        return service.create(request, CurrentUser.from(authentication));
    }

    @PutMapping("/{id}")
    public Quote update(@PathVariable Long id, @Valid @RequestBody QuoteRequest request,
                        Authentication authentication) {
        return service.update(id, request, CurrentUser.from(authentication));
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, Authentication authentication) {
        service.delete(id, CurrentUser.from(authentication));
    }
}