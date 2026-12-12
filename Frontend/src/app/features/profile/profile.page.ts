import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AuthService } from '@core/auth/auth.service';
import { API_ROUTES } from '@core/config/api-routes';
import { ComingSoon } from '@shared/ui/coming-soon/coming-soon';

/** Profile = Proprietaire of MS1. TODO(feature): editable form bound to PUT /api/proprietaires/{id}. */
@Component({
  selector: 'app-profile-page',
  imports: [MatIconModule, ComingSoon],
  template: `
    @if (auth.user(); as u) {
      <dl class="identity">
        <div>
          <dt>Prénom</dt>
          <dd>{{ u.prenom }}</dd>
        </div>
        <div>
          <dt>Nom</dt>
          <dd>{{ u.nom }}</dd>
        </div>
        <div>
          <dt>E-mail</dt>
          <dd>{{ u.email }}</dd>
        </div>
        <div>
          <dt>Téléphone</dt>
          <dd>{{ u.telephone }}</dd>
        </div>
      </dl>
    }
    <app-coming-soon
      title="Mon profil"
      service="MS1 · property-service"
      icon="person"
      [planned]="planned"
      [gatewayRoutes]="routes"
    />
  `,
  styles: `
    :host {
      display: flex;
      flex-direction: column-reverse;
    }
    .identity {
      display: grid;
      gap: var(--gr-space-3);
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      margin: var(--gr-space-4) 0 0;
      padding: var(--gr-space-5);
      background: var(--gr-surface);
      border: 1px solid var(--gr-line);
      border-radius: var(--gr-radius-lg);
      dt {
        font-size: 0.8rem;
        font-weight: 700;
        color: var(--gr-ink-muted);
      }
      dd {
        margin: 0;
        font-weight: 600;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfilePage {
  protected readonly auth = inject(AuthService);
  protected readonly routes = [API_ROUTES.property.proprietaires];
  protected readonly planned = [
    'Modifier vos coordonnées (nom, prénom, téléphone)',
    'Changer votre mot de passe (fournisseur d’identité)',
  ];
}
