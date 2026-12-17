package tn.esprit.georisk.pricingservice.service.impl;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import tn.esprit.georisk.pricingservice.config.PricingProperties;
import tn.esprit.georisk.pricingservice.domain.entities.Quote;
import tn.esprit.georisk.pricingservice.domain.entities.ZoneRiskCache;
import tn.esprit.georisk.pricingservice.domain.enums.QuoteStatus;
import tn.esprit.georisk.pricingservice.messaging.QuoteEventPublisher;
import tn.esprit.georisk.pricingservice.repository.QuoteRepository;
import tn.esprit.georisk.pricingservice.service.interfaces.IPremiumCalculator;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;
import tn.esprit.georisk.pricingservice.service.interfaces.IZoneScoreProvider;
import tn.esprit.georisk.pricingservice.web.dto.QuoteRequest;
import tn.esprit.georisk.pricingservice.web.dto.internal.DemandeDevisDto;

import java.time.LocalDate;
import java.util.List;

@Service
@RequiredArgsConstructor
public class QuoteServiceImpl implements IQuoteService {

    private final QuoteRepository repository;
    private final IZoneScoreProvider zoneScoreProvider;
    private final IPremiumCalculator premiumCalculator;
    private final PricingProperties pricing;
    private final QuoteEventPublisher eventPublisher;
    @Override
    public List<Quote> getAll() {
        return repository.findAll();
    }

    @Override
    public Quote getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Devis " + id + " introuvable"));
    }

    @Override
    public List<Quote> getByPropriete(Long proprieteId) {
        return repository.findByProprieteId(proprieteId);
    }

    @Override
    public Quote create(QuoteRequest request) {
        Quote quote = new Quote();
        applyRequest(quote, request);                        // champs envoyés par le client
        quote.setStatus(QuoteStatus.VALID);                  // un nouveau devis est toujours VALID
        quote.setValidUntil(LocalDate.now().plusDays(30));   // valable 30 jours
        return repository.save(quote);
    }

    @Override
    public Quote update(Long id, QuoteRequest request) {
        Quote existing = getById(id);                        // 404 si absent
        if (existing.getStatus() != QuoteStatus.VALID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le devis " + id + " n'est plus modifiable (" + existing.getStatus() + ")");
        }
        applyRequest(existing, request);                     // status et validUntil inchangés
        return repository.save(existing);
    }

    @Override
    public void delete(Long id) {
        Quote existing = getById(id);
        if (existing.getStatus() == QuoteStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Un devis accepté est lié à une police : suppression interdite");
        }
        repository.delete(existing);
    }

    /** Copie les données du client dans l'entité et fige le score de la zone. */
    private void applyRequest(Quote quote, QuoteRequest request) {
        ZoneRiskCache zone = zoneScoreProvider.currentZone(request.zoneId());   // MS5, sinon cache
        quote.setProprieteId(request.proprieteId());
        quote.setZone(zone);
        quote.setZoneScore(zone.getScore());                          // score figé au moment du devis
        quote.setInsuredValue(request.insuredValue());
        quote.setDeductible(request.deductible());
        quote.setPurePremium(request.purePremium());
        quote.setAnnualPremium(request.annualPremium());
    }
    @Override
    public void markAccepted(Long quoteId) {
        Quote quote = getById(quoteId);                    // 404 si le devis n'existe pas
        if (quote.getStatus() == QuoteStatus.ACCEPTED) {
            return;                                        // idempotent : message déjà traité
        }
        if (quote.getStatus() != QuoteStatus.VALID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le devis " + quoteId + " ne peut pas être accepté (" + quote.getStatus() + ")");
        }
        quote.setStatus(QuoteStatus.ACCEPTED);
        repository.save(quote);
    }
    @Override
    public Quote createFromDemande(DemandeDevisDto d) {
        ZoneRiskCache zone = zoneScoreProvider.currentZone(d.zoneId());            // S3 : MS5, sinon cache
        IPremiumCalculator.Premium prime = premiumCalculator.calculerPrime(
                d.valeur(), zone.getScore(), d.type(), d.etage(), d.anneeConstruction());

        Quote quote = new Quote();
        quote.setProprieteId(d.proprieteId());
        quote.setKeycloakUserId(d.keycloakUserId());
        quote.setType(d.type().toUpperCase());
        quote.setEtage(d.etage());
        quote.setAnneeConstruction(d.anneeConstruction());
        quote.setZone(zone);
        quote.setZoneScore(zone.getScore());                                       // score figé
        quote.setInsuredValue(d.valeur());
        quote.setDeductible(d.franchise() != null ? d.franchise() : pricing.standardDeductible());
        quote.setPurePremium(prime.pure());
        quote.setAnnualPremium(prime.annual());
        quote.setStatus(QuoteStatus.VALID);
        quote.setValidUntil(LocalDate.now().plusDays(30));
        return repository.save(quote);
    }
    @Override
    public int expireOutdated() {
        List<Quote> outdated = repository.findByStatusAndValidUntilBefore(QuoteStatus.VALID, LocalDate.now());
        for (Quote q : outdated) {
            q.setStatus(QuoteStatus.EXPIRED);
            repository.save(q);
            eventPublisher.quoteExpired(q.getId(), q.getProprieteId());   // MS1 remettra le logement en ENREGISTREE
        }
        return outdated.size();
    }

    @Override
    public int expireForPropriete(Long proprieteId) {
        List<Quote> valid = repository.findByProprieteId(proprieteId).stream()
                .filter(q -> q.getStatus() == QuoteStatus.VALID)   // un devis ACCEPTED est lié à une police : on n'y touche pas
                .toList();
        valid.forEach(q -> q.setStatus(QuoteStatus.EXPIRED));
        repository.saveAll(valid);
        return valid.size();
    }
}