import { ChangeDetectionStrategy, Component } from '@angular/core';
import { API_ROUTES } from '@core/config/api-routes';
import { ComingSoon } from '@shared/ui/coming-soon/coming-soon';

/** MS2 — policy-service. TODO(feature): contract list, detail, cancellation. */
@Component({
  selector: 'app-policies-page',
  imports: [ComingSoon],
  template: `
    <app-coming-soon
      title="Mes contrats"
      subtitle="Vos polices d'assurance habitation."
      service="MS2 · policy-service"
      icon="contract"
      [planned]="planned"
      [gatewayRoutes]="routes"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesPage {
  protected readonly routes = [API_ROUTES.policy.policies];
  protected readonly planned = [
    'Souscrire un contrat à partir d’un devis accepté',
    'Suivre le statut : proposé, actif, refusé, expiré, résilié',
    'Consulter plafond de garantie, franchise, dates et alertes liées au contrat',
  ];
}
