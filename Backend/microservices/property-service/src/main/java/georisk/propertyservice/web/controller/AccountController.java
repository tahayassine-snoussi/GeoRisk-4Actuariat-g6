package georisk.propertyservice.web.controller;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.service.interfaces.AccountService;
import georisk.propertyservice.web.dto.RegisterRequest;
import jakarta.validation.Valid;

@RestController
@RequestMapping("/api/proprietaires")
public class AccountController {

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public Proprietaire register(@Valid @RequestBody RegisterRequest request) {
        return accounts.register(request);
    }

    @GetMapping("/me")
    public Proprietaire me(@AuthenticationPrincipal Jwt jwt) {
        return accounts.currentOwner(jwt);
    }
}