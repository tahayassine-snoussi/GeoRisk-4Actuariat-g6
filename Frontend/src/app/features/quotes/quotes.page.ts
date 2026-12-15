import { ChangeDetectionStrategy, Component } from '@angular/core';
import { API_ROUTES } from '@core/config/api-routes';
import { ComingSoon } from '@shared/ui/coming-soon/coming-soon';

/** MS3 — pricing-service. TODO(feature): quote list, quote detail, "accept quote" action. */
@Component({
  selector: 'app-quotes-page',
  imports: [ComingSoon],
  template: `
    <app-coming-soon
      title="Mes devis"
      subtitle="Les primes calculées pour vos logements."
      service="MS3 · pricing-service"
      icon="request_quote"
      [planned]="planned"
      [gatewayRoutes]="routes"
    />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuotesPage {
  protected readonly routes = [API_ROUTES.pricing.quotes, API_ROUTES.pricing.zoneScores];
  protected readonly planned = [
    'Consulter les devis de chaque logement : valeur assurée, franchise, prime pure, prime annuelle',
    'Voir le score de zone utilisé pour le calcul et la date de fin de validité (30 jours)',
    'Accepter un devis valide pour lancer la souscription du contrat',
  ];
}
