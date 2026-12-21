package georisk.propertyservice.service.impl;

import feign.FeignException;
import georisk.propertyservice.client.ZoneDto;
import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.domain.entities.Propriete;
import georisk.propertyservice.domain.enums.StatutPropriete;
import georisk.propertyservice.repository.ProprietaireRepository;
import georisk.propertyservice.repository.ProprieteRepository;
import georisk.propertyservice.service.interfaces.IProprieteService;
import georisk.propertyservice.service.interfaces.IZoneService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import georisk.propertyservice.client.DevisDto;
import georisk.propertyservice.service.interfaces.ITarificationService;
import georisk.propertyservice.messaging.ProprieteEventPublisher;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

@Service
@lombok.extern.slf4j.Slf4j
@RequiredArgsConstructor
public class ProprieteServiceImpl implements IProprieteService {

    private static final BigDecimal VALEUR_MIN = new BigDecimal("20000");
    private static final BigDecimal VALEUR_MAX = new BigDecimal("2000000");

    private final ProprieteRepository repository;
    private final ProprietaireRepository proprietaireRepository;
    private final IZoneService zoneService;
    private final ITarificationService tarificationService;
    private final ProprieteEventPublisher eventPublisher;
    @Override
    public List<Propriete> getAll() {
        return repository.findAll();
    }

    @Override
    public Propriete getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Propriété " + id + " introuvable"));
    }

    @Override
    public List<Propriete> getByVille(String ville) {
        return repository.findByVille(ville);
    }

    @Override
    public List<Propriete> getByStatut(StatutPropriete statut) {
        return repository.findByStatut(statut);
    }

    @Override
    public List<Propriete> getByProprietaire(Long idProprietaire) {
        return repository.findByProprietaire_IdProprietaire(idProprietaire);
    }

    @Override
    @Transactional
    public Propriete create(Propriete propriete) {
        verifierChamps(propriete);
        verifierValeur(propriete.getValeur());

        if (propriete.getProprietaire() == null
                || propriete.getProprietaire().getIdProprietaire() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Le propriétaire est obligatoire");
        }
        Long idProprietaire = propriete.getProprietaire().getIdProprietaire();
        Proprietaire proprietaire = proprietaireRepository.findById(idProprietaire)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND,
                        "Propriétaire " + idProprietaire + " introuvable"));

        propriete.setIdPropriete(null);
        propriete.setProprietaire(proprietaire);
        propriete.setQuoteId(null);
        propriete.setStatut(StatutPropriete.ENREGISTREE);
        // S1 : la zone est déterminée par MS5 (et non plus fiée au navigateur)
        propriete.setZoneId(resolveZone(
                propriete.getLatitude(), propriete.getLongitude(), propriete.getZoneId()));
        Propriete saved = repository.save(propriete);     // statut ENREGISTREE, id généré
        return tarifer(saved);                            // S2 : devis chez MS3
    }

    @Override
    @Transactional
    public Propriete update(Long id, Propriete data) {
        verifierChamps(data);
        verifierValeur(data.getValeur());

        Propriete existing = getById(id);
        existing.setAdresse(data.getAdresse());
        existing.setVille(data.getVille());
        existing.setLatitude(data.getLatitude());
        existing.setLongitude(data.getLongitude());
        existing.setZoneId(resolveZone(
                data.getLatitude(), data.getLongitude(), data.getZoneId()));
        existing.setType(data.getType());
        existing.setSurfaceM2(data.getSurfaceM2());
        existing.setAnneeConstruction(data.getAnneeConstruction());
        existing.setEtage(data.getEtage());
        existing.setValeur(data.getValeur());
        // proprietaire, quoteId et statut non modifiables ici
        return repository.save(existing);
    }

    @Override
    @Transactional
    public void delete(Long id) {
        Propriete existing = getById(id);
        // Seul un logement assuré est protégé : son devis est ACCEPTED, lié à une police.
        if (existing.getStatut() == StatutPropriete.ASSUREE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "La propriété " + id + " est assurée (devis " + existing.getQuoteId()
                            + ") : suppression interdite");
        }
        repository.delete(existing);
        publierApresCommit(id);   // MS3 passera ses devis VALID de ce logement en EXPIRED
    }

    /** Le message part seulement si la suppression est validée en base (pas d'événement sur un rollback). */
    private void publierApresCommit(Long proprieteId) {
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                eventPublisher.publierSupprimee(proprieteId);
            }
        });
    }

    /** Champs obligatoires et plausibles : évite les erreurs 500 et les données incohérentes. */
    private void verifierChamps(Propriete p) {
        if (p.getAdresse() == null || p.getAdresse().isBlank() || p.getAdresse().length() > 200) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "L'adresse est obligatoire (200 caractères maximum).");
        }
        if (p.getVille() == null || p.getVille().isBlank() || p.getVille().length() > 80) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La ville est obligatoire (80 caractères maximum).");
        }
        if (p.getType() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Le type de logement est obligatoire.");
        }
        if (p.getSurfaceM2() < 9 || p.getSurfaceM2() > 5000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La surface doit être comprise entre 9 et 5000 m².");
        }
        int annee = java.time.Year.now().getValue();
        if (p.getAnneeConstruction() != null
                && (p.getAnneeConstruction() < 1800 || p.getAnneeConstruction() > annee)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "L'année de construction doit être comprise entre 1800 et " + annee + ".");
        }
        if (p.getEtage() != null && (p.getEtage() < 0 || p.getEtage() > 60)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "L'étage doit être compris entre 0 et 60.");
        }
        // 0/0 = « non renseigné » ; sinon le point doit se trouver en Tunisie.
        boolean renseigne = p.getLatitude() != 0 || p.getLongitude() != 0;
        if (renseigne && (p.getLatitude() < 30.0 || p.getLatitude() > 37.8
                || p.getLongitude() < 7.0 || p.getLongitude() > 12.0)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "L'emplacement doit se trouver en Tunisie.");
        }
        p.setAdresse(p.getAdresse().trim());
        p.setVille(p.getVille().trim());
    }

    private void verifierValeur(BigDecimal valeur) {
        if (valeur == null || valeur.compareTo(VALEUR_MIN) < 0 || valeur.compareTo(VALEUR_MAX) > 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "La valeur doit être comprise entre 20 000 et 2 000 000 TND");
        }
    }

    /** S1 : la zone vient de MS5. Si MS5 est en panne, on garde la zone choisie par le propriétaire. */
    private String resolveZone(double lat, double lon, String zoneChosenByClient) {
        if (lat == 0 && lon == 0) {
            log.info("S1 ignoré : latitude/longitude à 0, zone du client conservée ({})", zoneChosenByClient);
            return zoneChosenByClient;
        }
        try {
            String zone = zoneService.locate(lat, lon).map(ZoneDto::id).orElse(null);
            log.info("S1 : MS5 a décidé zoneId={} pour ({}, {})", zone, lat, lon);
            return zone;
        } catch (RuntimeException e) {
            log.warn("S1 : appel à MS5 échoué ({}), zone du client conservée : {}",
                    e.getClass().getSimpleName() + " - " + e.getMessage(), zoneChosenByClient);
            return zoneChosenByClient;
        }
    }

    // communication asynchrone
    @Override
    @Transactional
    public void marquerAssuree(Long proprieteId, Long quoteId) {
        Propriete p = getById(proprieteId);          // 404 si introuvable
        if (p.getStatut() == StatutPropriete.ASSUREE) {
            return;                                  // idempotent : message déjà traité
        }
        p.setStatut(StatutPropriete.ASSUREE);
        if (quoteId != null) p.setQuoteId(quoteId);
        repository.save(p);
    }

    /** S2 : succès → quoteId + TARIFEE ; échec → reste ENREGISTREE (la création réussit quand même). */
    private Propriete tarifer(Propriete p) {
        if (p.getZoneId() == null) {
            log.info("S2 ignoré : propriété {} hors zone couverte, pas de devis", p.getIdPropriete());
            return p;
        }
        DevisDto devis;
        try {
            devis = tarificationService.demanderDevis(p);
        } catch (RuntimeException e) {
            log.warn("S2 : devis impossible pour la propriété {} ({} - {}), elle reste ENREGISTREE",
                    p.getIdPropriete(), e.getClass().getSimpleName(), e.getMessage());
            return p;
        }
        if (devis == null || devis.id() == null) {
            log.warn("S2 : réponse de MS3 sans id de devis pour la propriété {}", p.getIdPropriete());
            return p;
        }
        p.setQuoteId(devis.id());
        p.setStatut(StatutPropriete.TARIFEE);
        log.info("S2 : devis {} créé par MS3 pour la propriété {} → TARIFEE", devis.id(), p.getIdPropriete());
        return repository.save(p);
    }

    /** Redemande le devis d'une propriété restée ENREGISTREE (MS3 était en panne). */
    @Override
    @Transactional
    public Propriete redemanderDevis(Long id) {
        Propriete p = getById(id);
        if (p.getStatut() != StatutPropriete.ENREGISTREE) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Cette propriété a déjà un devis ou une police.");
        }
        if (p.getZoneId() == null || p.getZoneId().isBlank()) {
            p.setZoneId(retrouverZone(p));           // S1 rejoué avant S2
        }
        Propriete result = tarifer(p);
        if (result.getStatut() != StatutPropriete.TARIFEE) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Le service de tarification est indisponible, réessayez plus tard.");
        }
        return result;
    }

    /** S1 rejoué : renvoie la zone, ou une erreur qui dit pourquoi elle reste inconnue. */
    private String retrouverZone(Propriete p) {
        if (p.getLatitude() == 0 && p.getLongitude() == 0) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                    "Zone de risque inconnue : modifiez le logement pour la renseigner.");
        }
        Optional<ZoneDto> zone;
        try {
            zone = zoneService.locate(p.getLatitude(), p.getLongitude());
        } catch (RuntimeException e) {
            log.warn("S1 : appel à MS5 échoué pour la propriété {} ({} - {})",
                    p.getIdPropriete(), e.getClass().getSimpleName(), e.getMessage());
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Zone de risque inconnue et service de risque indisponible, réessayez plus tard.");
        }
        return zone.map(ZoneDto::id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNPROCESSABLE_CONTENT,
                        "Ce logement est hors de la zone couverte : vérifiez son emplacement."));
    }

    /** quote.expired : le devis a expiré chez MS3 → le logement redevient ENREGISTREE (nouveau devis possible). */
    @Override
    @Transactional
    public void remettreEnregistree(Long proprieteId, Long quoteId) {
        Propriete p = repository.findById(proprieteId).orElse(null);
        if (p == null) {
            log.info("quote.expired ignoré : propriété {} introuvable (supprimée entre-temps)", proprieteId);
            return;                                  // pas de retry/DLQ pour un logement supprimé
        }
        if (p.getStatut() != StatutPropriete.TARIFEE) {
            log.info("quote.expired ignoré : propriété {} est {} (assurée ou déjà remise à zéro)",
                    proprieteId, p.getStatut());
            return;                                  // ASSUREE jamais touchée ; idempotent
        }
        if (quoteId != null && !quoteId.equals(p.getQuoteId())) {
            log.info("quote.expired ignoré : devis {} n'est plus le devis courant ({}) de la propriété {}",
                    quoteId, p.getQuoteId(), proprieteId);
            return;                                  // message ancien : un devis plus récent existe
        }
        p.setStatut(StatutPropriete.ENREGISTREE);
        p.setQuoteId(null);
        repository.save(p);
        log.info("quote.expired : propriété {} remise en ENREGISTREE", proprieteId);
    }


}