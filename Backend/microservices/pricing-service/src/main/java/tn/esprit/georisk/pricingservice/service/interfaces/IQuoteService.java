package tn.esprit.georisk.pricingservice.service.interfaces;

import tn.esprit.georisk.pricingservice.domain.entities.Quote;
import tn.esprit.georisk.pricingservice.web.dto.QuoteRequest;
import tn.esprit.georisk.pricingservice.web.dto.internal.DemandeDevisDto;

import java.math.BigDecimal;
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
    // S2 : devis demandé par MS1, prime calculée par MS3
    Quote createFromDemande(DemandeDevisDto demande);
    // asynchrone : devis VALID dont la date est dépassée -> EXPIRED (+ quote.expired)
    int expireOutdated();

    // asynchrone : logement supprimé dans MS1 -> ses devis VALID passent à EXPIRED
    int expireForPropriete(Long proprieteId);
    // S5 : recalcul de la prime quand MS2 change la franchise
    Quote reprice(Long id, BigDecimal franchise);
}