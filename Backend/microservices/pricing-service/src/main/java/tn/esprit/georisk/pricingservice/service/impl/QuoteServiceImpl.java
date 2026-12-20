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
import tn.esprit.georisk.pricingservice.security.CurrentUser;
import tn.esprit.georisk.pricingservice.service.interfaces.IPremiumCalculator;
import tn.esprit.georisk.pricingservice.service.interfaces.IQuoteService;
import tn.esprit.georisk.pricingservice.service.interfaces.IZoneScoreProvider;
import tn.esprit.georisk.pricingservice.web.dto.QuoteRequest;
import tn.esprit.georisk.pricingservice.web.dto.internal.DemandeDevisDto;

import java.math.BigDecimal;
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
    public Quote getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Devis " + id + " introuvable"));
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
        BigDecimal franchise = d.franchise() != null ? d.franchise() : pricing.standardDeductible();
        premiumCalculator.verifier(d.valeur(), d.type(), franchise);                // 400 avant d'appeler MS5
        ZoneRiskCache zone = zoneScoreProvider.currentZone(d.zoneId());            // S3 : MS5, sinon cache
        IPremiumCalculator.Premium prime = premiumCalculator.calculerPrime(
                d.valeur(), zone.getScore(), d.type(), d.etage(), d.anneeConstruction(), franchise);

        Quote quote = new Quote();
        quote.setProprieteId(d.proprieteId());
        quote.setKeycloakUserId(d.keycloakUserId());
        quote.setType(d.type().toUpperCase());
        quote.setEtage(d.etage());
        quote.setAnneeConstruction(d.anneeConstruction());
        quote.setZone(zone);
        quote.setZoneScore(zone.getScore());                                       // score figé
        quote.setInsuredValue(d.valeur());
        quote.setDeductible(franchise);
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
    /** S5 : MS2 change la franchise -> même devis, prime recalculée avec le score figé (pas d'appel à MS5). */
    @Override
    public Quote reprice(Long id, BigDecimal franchise) {
        Quote quote = getById(id);                                           // 404
        if (quote.getStatus() != QuoteStatus.VALID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le devis " + id + " ne peut plus être recalculé (" + quote.getStatus() + ")");
        }
        if (quote.getType() == null) {                                       // devis créé avant S2
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le devis " + id + " n'a pas les caractéristiques du logement : impossible de le recalculer");
        }
        IPremiumCalculator.Premium prime = premiumCalculator.calculerPrime(
                quote.getInsuredValue(), quote.getZoneScore(), quote.getType(),
                quote.getEtage(), quote.getAnneeConstruction(), franchise);   // 400 si franchise invalide
        quote.setDeductible(franchise);
        quote.setPurePremium(prime.pure());
        quote.setAnnualPremium(prime.annual());
        return repository.save(quote);                                       // même id, même validité
    }
    @Override
    public List<Quote> getAll(CurrentUser user) {
        return user.admin() ? repository.findAll() : repository.findByKeycloakUserId(user.id());
    }

    @Override
    public Quote getById(Long id, CurrentUser user) {
        Quote quote = getById(id);                           // 404 si absent
        if (!user.admin() && !user.id().equals(quote.getKeycloakUserId())) {
            // même réponse qu'un devis inexistant : on ne révèle pas qu'il existe
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Devis " + id + " introuvable");
        }
        return quote;
    }

    @Override
    public List<Quote> getByPropriete(Long proprieteId, CurrentUser user) {
        return user.admin()
                ? repository.findByProprieteId(proprieteId)
                : repository.findByProprieteIdAndKeycloakUserId(proprieteId, user.id());
    }

    @Override
    public Quote create(QuoteRequest request, CurrentUser user) {
        Quote quote = new Quote();
        applyRequest(quote, request);                        // champs envoyés par le client
        quote.setKeycloakUserId(user.id());                  // le devis appartient à celui qui le crée
        quote.setStatus(QuoteStatus.VALID);                  // un nouveau devis est toujours VALID
        quote.setValidUntil(LocalDate.now().plusDays(30));   // valable 30 jours
        return repository.save(quote);
    }

    @Override
    public Quote update(Long id, QuoteRequest request, CurrentUser user) {
        Quote existing = getById(id, user);                  // 404 si absent ou pas à lui
        if (existing.getStatus() != QuoteStatus.VALID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le devis " + id + " n'est plus modifiable (" + existing.getStatus() + ")");
        }
        applyRequest(existing, request);                     // status et validUntil inchangés
        return repository.save(existing);
    }

    @Override
    public void delete(Long id, CurrentUser user) {
        Quote existing = getById(id, user);                  // 404 si absent ou pas à lui
        if (existing.getStatus() == QuoteStatus.ACCEPTED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Un devis accepté est lié à une police : suppression interdite");
        }
        repository.delete(existing);
    }
}