import { ChangeDetectionStrategy, Component } from '@angular/core';
import { API_ROUTES } from '@core/config/api-routes';
import { ComingSoon } from '@shared/ui/coming-soon/coming-soon';

/** MS4 — claims-service. TODO(feature): declaration form, claim timeline, expertise detail. */
@Component({
  selector: 'app-claims-page',
  imports: [ComingSoon],
  template: `
    <app-coming-soon
      title="Mes sinistres"
      subtitle="Déclarez un dégât et suivez son traitement."
      service="MS4 · claims-service"
      icon="flood"
      [planned]="planned"
      [gatewayRoutes]="routes"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClaimsPage {
  protected readonly routes = [API_ROUTES.claims.claims, API_ROUTES.claims.expertises];
  protected readonly planned = [
    'Déclarer un sinistre : date de l’incident, dommages estimés',
    'Suivre les étapes : déclaré, en expertise, accepté ou refusé, payé',
    'Consulter le rapport d’expertise et le montant indemnisé',
  ];
}
