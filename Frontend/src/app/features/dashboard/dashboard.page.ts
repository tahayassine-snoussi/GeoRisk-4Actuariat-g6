import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '@core/api/claims.api';
import { PolicyApi } from '@core/api/policy.api';
import { PricingApi } from '@core/api/pricing.api';
import { PropertyApi } from '@core/api/property.api';
import { AuthService } from '@core/auth/auth.service';
import { NotificationsStore } from '@core/notifications/notifications.store';
import { APP_NAV } from '@layout/nav-items';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { forkJoin, map, of, switchMap } from 'rxjs';

/**
 * Welcome page of the member area.
 * It only READS the mock APIs to show the template with realistic content;
 * no business rule lives here.
 */
@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    TndPipe,
    PageHeader,
  ],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPage {
  protected readonly auth = inject(AuthService);
  protected readonly notifications = inject(NotificationsStore);
  private readonly propertyApi = inject(PropertyApi);
  private readonly pricingApi = inject(PricingApi);
  private readonly policyApi = inject(PolicyApi);
  private readonly claimsApi = inject(ClaimsApi);

  protected readonly shortcuts = APP_NAV;

  private readonly ownerId = this.auth.user()?.id ?? 0;

  protected readonly summary = toSignal(
    forkJoin({
      proprietes: this.propertyApi.listByOwner(this.ownerId),
      policies: this.policyApi.listByOwner(this.ownerId),
      claims: this.claimsApi.listByOwner(this.ownerId),
    }).pipe(
      switchMap(({ proprietes, policies, claims }) =>
        (proprietes.length
          ? forkJoin(proprietes.map((p) => this.pricingApi.listByProperty(p.idPropriete)))
          : of([])
        ).pipe(
          map((quoteLists) => ({
            proprietes: proprietes.length,
            validQuotes: quoteLists.flat().filter((q) => q.status === 'VALID'),
            activePolicies: policies.filter((p) => p.status === 'ACTIVE'),
            openClaims: claims.filter((c) => !['PAID', 'REJECTED', 'DISMISSED'].includes(c.status))
              .length,
          })),
        ),
      ),
    ),
  );

  protected readonly greeting = computed(() => {
    const h = new Date().getHours();
    return h < 18 ? 'Bonjour' : 'Bonsoir';
  });
}
