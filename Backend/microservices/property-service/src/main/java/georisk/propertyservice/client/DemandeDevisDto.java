package georisk.propertyservice.client;

import java.math.BigDecimal;

/** Requête S2 : MS1 → MS3. Noms identiques à ceux du contrat. */
public record DemandeDevisDto(
        Long proprieteId,
        String keycloakUserId,
        String zoneId,
        String type,
        Integer etage,
        Integer anneeConstruction,
        BigDecimal valeur,
        BigDecimal franchise) {}   // null = franchise standard