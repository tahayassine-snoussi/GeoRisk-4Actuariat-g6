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
        BigDecimal franchise = d.franchise() != null ? d.franchise() : pricing.getStandardDeductible();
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
    public Quote create(QuoteRequest r, CurrentUser user) {
        // Même calcul que S2 : vérification (400), score MS5 ou cache (404/503), prime, VALID 30 jours.
        // Le propriétaire est celui du jeton, jamais une valeur envoyée par le client.
        return createFromDemande(new DemandeDevisDto(
                r.proprieteId(), user.id(), r.zoneId(), r.type(), r.etage(),
                r.anneeConstruction(), r.insuredValue(), r.deductible()));
    }

    @Override
    public Quote update(Long id, QuoteRequest r, CurrentUser user) {
        Quote existing = getById(id, user);                  // 404 si absent ou pas à lui
        if (existing.getStatus() != QuoteStatus.VALID) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le devis " + id + " n'est plus modifiable (" + existing.getStatus() + ")");
        }
        // Le score figé appartient à ce logement et à cette zone : en changer = nouveau devis (POST)
        if (!existing.getProprieteId().equals(r.proprieteId())
                || !existing.getZone().getZoneId().equals(r.zoneId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Le logement et la zone d'un devis ne changent pas : créez un nouveau devis");
        }
        BigDecimal franchise = r.deductible() != null ? r.deductible() : pricing.getStandardDeductible();
        // Tarif garanti 30 jours : recalcul avec le score ENREGISTRÉ dans le devis (pas d'appel à MS5)
        IPremiumCalculator.Premium prime = premiumCalculator.calculerPrime(
                r.insuredValue(), existing.getZoneScore(), r.type(),
                r.etage(), r.anneeConstruction(), franchise);   // 400 si type ou franchise invalide
        existing.setType(r.type().toUpperCase());
        existing.setEtage(r.etage());
        existing.setAnneeConstruction(r.anneeConstruction());
        existing.setInsuredValue(r.insuredValue());
        existing.setDeductible(franchise);
        existing.setPurePremium(prime.pure());
        existing.setAnnualPremium(prime.annual());
        return repository.save(existing);                    // même id, même validUntil, même score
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