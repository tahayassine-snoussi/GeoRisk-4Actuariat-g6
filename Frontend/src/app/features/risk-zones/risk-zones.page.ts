import { ChangeDetectionStrategy, Component } from '@angular/core';
import { API_ROUTES } from '@core/config/api-routes';
import { ComingSoon } from '@shared/ui/coming-soon/coming-soon';

/** MS5 — risk-engine-service (FastAPI). TODO(feature): zone map, zone detail, active alerts. */
@Component({
  selector: 'app-risk-zones-page',
  imports: [ComingSoon],
  template: `
    <app-coming-soon
      title="Zones à risque"
      subtitle="Le score d'inondation des zones où se trouvent vos logements."
      service="MS5 · risk-engine-service"
      icon="map"
      [planned]="planned"
      [gatewayRoutes]="routes"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskZonesPage {
  protected readonly routes = [API_ROUTES.risk.zones];
  protected readonly planned = [
    'Carte des zones avec leur score de risque (0 à 100)',
    'Détail d’une zone : altitude, distance au cours d’eau, crues passées',
    'Alertes orange / rouge en cours sur vos zones',
  ];
}
