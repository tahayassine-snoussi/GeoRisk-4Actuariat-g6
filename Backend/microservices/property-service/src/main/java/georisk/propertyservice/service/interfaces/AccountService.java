package georisk.propertyservice.service.interfaces;

import org.springframework.security.oauth2.jwt.Jwt;

import georisk.propertyservice.domain.entities.Proprietaire;
import georisk.propertyservice.web.dto.RegisterRequest;

public interface AccountService {
    Proprietaire register(RegisterRequest request);
    Proprietaire currentOwner(Jwt jwt);
}