package georisk.propertyservice.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** Corps de PUT /api/proprietaires/me. L'e-mail (identifiant Keycloak) n'est pas modifiable ici. */
public record ProfileUpdateRequest(
        @NotBlank(message = "Le prénom est obligatoire.")
        @Size(max = 60, message = "Le prénom est trop long.")
        String prenom,

        @NotBlank(message = "Le nom est obligatoire.")
        @Size(max = 60, message = "Le nom est trop long.")
        String nom,

        @NotBlank(message = "Le téléphone est obligatoire.")
        @Pattern(regexp = "^(\\+216)?[0-9 ]{8,12}$",
                message = "Le numéro de téléphone est invalide.")
        String telephone,

        /** Data URL de la photo, ou null pour la retirer. */
        @Size(max = 400_000, message = "La photo est trop volumineuse.")
        String photo) {
}