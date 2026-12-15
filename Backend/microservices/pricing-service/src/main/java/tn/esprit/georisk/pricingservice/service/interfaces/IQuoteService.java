package tn.esprit.georisk.pricingservice.service.interfaces;

import tn.esprit.georisk.pricingservice.domain.entities.Quote;
import tn.esprit.georisk.pricingservice.web.dto.QuoteRequest;

import java.util.List;

public interface IQuoteService {
    List<Quote> getAll();
    Quote getById(Long id);
    List<Quote> getByPropriete(Long proprieteId);
    Quote create(QuoteRequest request);
    Quote update(Long id, QuoteRequest request);
    void delete(Long id);
    // communication asynchrone : un contrat a été émis à partir de ce devis
    void markAccepted(Long quoteId);
}