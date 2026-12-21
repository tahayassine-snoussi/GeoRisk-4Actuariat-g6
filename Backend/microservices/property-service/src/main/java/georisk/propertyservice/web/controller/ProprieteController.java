package georisk.propertyservice.web.controller;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.domain.entities.Propriete;
import georisk.propertyservice.domain.enums.StatutPropriete;
import georisk.propertyservice.service.interfaces.AccountService;
import georisk.propertyservice.service.interfaces.IProprieteService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/proprietes")
@RequiredArgsConstructor
@PreAuthorize("hasAnyRole('CLIENT','ADMIN')")
public class ProprieteController {

    private final IProprieteService service;
    private final AccountService accounts;

    /** Les propriétés du propriétaire connecté uniquement. */
    @GetMapping
    public List<Propriete> getAll(@AuthenticationPrincipal Jwt jwt) {
        Proprietaire owner = accounts.currentOwner(jwt);
        return service.getByProprietaire(owner.getIdProprietaire());
    }

    @GetMapping("/{id}")
    public Propriete getById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return owned(id, accounts.currentOwner(jwt));
    }

    @GetMapping("/ville/{ville}")
    public List<Propriete> getByVille(@PathVariable String ville, @AuthenticationPrincipal Jwt jwt) {
        Proprietaire owner = accounts.currentOwner(jwt);
        return service.getByVille(ville).stream()
                .filter(p -> isOwnedBy(p, owner))
                .toList();
    }

    @GetMapping("/statut/{statut}")
    public List<Propriete> getByStatut(@PathVariable StatutPropriete statut, @AuthenticationPrincipal Jwt jwt) {
        Proprietaire owner = accounts.currentOwner(jwt);
        return service.getByStatut(statut).stream()
                .filter(p -> isOwnedBy(p, owner))
                .toList();
    }

    @GetMapping("/proprietaire/{idProprietaire}")
    public List<Propriete> getByProprietaire(@PathVariable Long idProprietaire,
                                             @AuthenticationPrincipal Jwt jwt) {
        Proprietaire owner = accounts.currentOwner(jwt);
        if (!owner.getIdProprietaire().equals(idProprietaire)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        return service.getByProprietaire(idProprietaire);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Propriete create(@RequestBody Propriete propriete, @AuthenticationPrincipal Jwt jwt) {
        // Le propriétaire est celui du token, jamais celui envoyé par le client.
        propriete.setProprietaire(accounts.currentOwner(jwt));
        return service.create(propriete);
    }

    @PutMapping("/{id}")
    public Propriete update(@PathVariable Long id, @RequestBody Propriete propriete,
                            @AuthenticationPrincipal Jwt jwt) {
        owned(id, accounts.currentOwner(jwt));
        return service.update(id, propriete);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        owned(id, accounts.currentOwner(jwt));
        service.delete(id);
    }

    /** Renvoie la propriété si elle appartient au propriétaire, sinon 404 (on ne révèle pas son existence). */
    private Propriete owned(Long id, Proprietaire owner) {
        Propriete p = service.getById(id);
        if (!isOwnedBy(p, owner)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Propriété " + id + " introuvable");
        }
        return p;
    }

    private boolean isOwnedBy(Propriete p, Proprietaire owner) {
        return p.getProprietaire() != null
                && owner.getIdProprietaire().equals(p.getProprietaire().getIdProprietaire());
    }

    @PostMapping("/{id}/devis")
    public Propriete redemanderDevis(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        owned(id, accounts.currentOwner(jwt));      // 404 si ce n'est pas sa propriété
        return service.redemanderDevis(id);
    }

    /** Admin uniquement : les logements d'un propriétaire donné. */
    @GetMapping("/admin/proprietaire/{idProprietaire}")
    @PreAuthorize("hasRole('ADMIN')")
    public List<Propriete> getByProprietaireForAdmin(@PathVariable Long idProprietaire) {
        return service.getByProprietaire(idProprietaire);
    }
}