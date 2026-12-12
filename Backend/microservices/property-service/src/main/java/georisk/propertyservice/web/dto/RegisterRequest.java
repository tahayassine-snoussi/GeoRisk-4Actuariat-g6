package georisk.propertyservice.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RegisterRequest(
        @NotBlank(message = "Le prénom est obligatoire.")
        @Size(max = 60, message = "Le prénom est trop long.")
        String prenom,

        @NotBlank(message = "Le nom est obligatoire.")
        @Size(max = 60, message = "Le nom est trop long.")
        String nom,

        @NotBlank(message = "L'adresse e-mail est obligatoire.")
        @Email(message = "L'adresse e-mail est invalide.")
        String email,

        @NotBlank(message = "Le téléphone est obligatoire.")
        @Pattern(regexp = "^(\\+216)?[0-9 ]{8,12}$",
                message = "Le numéro de téléphone est invalide.")
        String telephone,

        @NotBlank(message = "Le mot de passe est obligatoire.")
        @Pattern(regexp = "^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,128}$",
                message = "Mot de passe : 8 caractères minimum, une majuscule, une minuscule et un chiffre.")
        String password) {
}