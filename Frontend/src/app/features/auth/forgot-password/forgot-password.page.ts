import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthShell } from '../auth-shell/auth-shell';

/**
 * Placeholder.
 * TODO(auth): with Keycloak, password reset is handled by its own "forgot password" flow;
 * otherwise a gateway endpoint is needed. Nothing is wired yet.
 */
@Component({
  selector: 'app-forgot-password-page',
  imports: [RouterLink, MatButtonModule, MatIconModule, AuthShell],
  template: `
    <app-auth-shell
      title="Mot de passe oublié"
      subtitle="La réinitialisation du mot de passe arrive bientôt."
    >
      <div class="hint">
        <mat-icon>construction</mat-icon>
        <span>
          Cette fonctionnalité sera branchée sur le fournisseur d'identité (JWT / Keycloak). En
          attendant, contactez-nous depuis la page d'accueil.
        </span>
      </div>
      <p class="switch">
        <a routerLink="/connexion">Retour à la connexion</a>
      </p>
    </app-auth-shell>
  `,
  styleUrl: '../auth-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForgotPasswordPage {}
