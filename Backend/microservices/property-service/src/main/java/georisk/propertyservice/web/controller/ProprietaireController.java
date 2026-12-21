package georisk.propertyservice.web.controller;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.service.interfaces.AccountService;
import georisk.propertyservice.service.interfaces.IProprietaireService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/proprietaires")
@RequiredArgsConstructor
public class ProprietaireController {

    private final IProprietaireService service;
    private final AccountService accounts;

    /** Admin uniquement. */
    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    public List<Proprietaire> getAll() {
        return service.getAll();
    }

    @GetMapping("/{id}")
    public Proprietaire getById(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        checkSelf(id, jwt);
        return service.getById(id);
    }

    @GetMapping("/keycloak/{keycloakUserId}")
    public Proprietaire getByKeycloakUserId(@PathVariable String keycloakUserId,
                                            @AuthenticationPrincipal Jwt jwt) {
        if (!jwt.getSubject().equals(keycloakUserId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
        return service.getByKeycloakUserId(keycloakUserId);
    }

    /** Admin uniquement. Les utilisateurs passent par /register. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasRole('ADMIN')")
    public Proprietaire create(@RequestBody Proprietaire proprietaire) {
        return service.create(proprietaire);
    }

    @PutMapping("/{id}")
    public Proprietaire update(@PathVariable Long id, @RequestBody Proprietaire proprietaire,
                               @AuthenticationPrincipal Jwt jwt) {
        checkSelf(id, jwt);
        return service.update(id, proprietaire);
    }

    /** Admin uniquement. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasRole('ADMIN')")
    public void delete(@PathVariable Long id) {
        service.delete(id);
    }

    private void checkSelf(Long id, Jwt jwt) {
        Proprietaire me = accounts.currentOwner(jwt);
        if (!me.getIdProprietaire().equals(id)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Accès refusé");
        }
    }
}