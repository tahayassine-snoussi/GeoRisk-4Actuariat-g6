import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '@core/api/claims.api';
import { PolicyApi } from '@core/api/policy.api';
import { PricingApi } from '@core/api/pricing.api';
import { PropertyApi } from '@core/api/property.api';
import { AuthService } from '@core/auth/auth.service';
import { Propriete, StatutPropriete } from '@core/models';
import { NotificationsStore } from '@core/notifications/notifications.store';
import { APP_NAV } from '@layout/nav-items';
import { CountUp } from '@shared/directives/count-up.directive';
import { Avatar } from '@shared/ui/avatar/avatar';
import { LocationPicker, MapPin } from '@shared/ui/location-picker/location-picker';
import { catchError, forkJoin, of } from 'rxjs';
import { STATUT_META, TYPE_META, zoneLabel } from '../properties/property.helpers';

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const STATUT_COLORS: Record<StatutPropriete, string> = {
  ENREGISTREE: '#1e3a5f',
  TARIFEE: '#2bb3b1',
  ASSUREE: '#2e7d5b',
};

interface Dossier {
  validQuotes: number;
  activePolicies: number;
  openClaims: number;
}

/** Welcome page of the member area: real property data (MS1) + a preview of the other services. */
@Component({
  selector: 'app-dashboard-page',
  imports: [
    RouterLink,
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    CountUp,
    Avatar,
    LocationPicker,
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

  protected readonly today = new Date();
  protected readonly shortcuts = APP_NAV;
  protected readonly typeMeta = TYPE_META;
  protected readonly statutMeta = STATUT_META;
  protected readonly zoneLabel = zoneLabel;
  protected readonly radius = RADIUS;
  protected readonly circumference = CIRCUMFERENCE;

  protected readonly items = signal<Propriete[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);
  protected readonly dossier = signal<Dossier | null>(null);

  protected readonly greeting = computed(() => (new Date().getHours() < 18 ? 'Bonjour' : 'Bonsoir'));

  protected readonly stats = computed(() => {
    const list = this.items();
    return {
      count: list.length,
      value: list.reduce((s, p) => s + (p.valeur ?? 0), 0),
      surface: Math.round(list.reduce((s, p) => s + (p.surfaceM2 ?? 0), 0)),
      insured: list.filter((p) => p.statut === 'ASSUREE').length,
      located: list.filter((p) => !!p.zoneId).length,
    };
  });

  protected readonly insuredPct = computed(() => {
    const s = this.stats();
    return s.count ? Math.round((s.insured / s.count) * 100) : 0;
  });

  /** Donut segments (one per status that has at least one property). */
  protected readonly segments = computed(() => {
    const list = this.items();
    const total = list.length || 1;
    let offset = 0;
    return (Object.keys(STATUT_META) as StatutPropriete[])
      .map((statut) => {
        const count = list.filter((p) => p.statut === statut).length;
        const length = (count / total) * CIRCUMFERENCE;
        const seg = { statut, count, length, offset, color: STATUT_COLORS[statut] };
        offset += length;
        return seg;
      })
      .filter((s) => s.count > 0);
  });

  protected readonly recent = computed(() =>
    [...this.items()].sort((a, b) => b.idPropriete - a.idPropriete).slice(0, 4),
  );

  protected readonly pins = computed<MapPin[]>(() =>
    this.items()
      .filter((p) => p.latitude && p.longitude)
      .map((p) => ({ lat: p.latitude, lon: p.longitude, label: `${p.adresse}, ${p.ville}` })),
  );

  /** Onboarding checklist, computed from the real data. */
  protected readonly steps = computed(() => {
    const s = this.stats();
    const d = this.dossier();
    return [
      { label: 'Ajouter un logement', done: s.count > 0, icon: 'add_home', link: '/espace/proprietes' },
      {
        label: 'Le placer sur la carte',
        done: s.count > 0 && s.located === s.count,
        icon: 'pin_drop',
        link: '/espace/proprietes',
      },
      { label: 'Obtenir un devis', done: (d?.validQuotes ?? 0) > 0 || s.insured > 0, icon: 'request_quote', link: '/espace/devis' },
      { label: 'Souscrire un contrat', done: (d?.activePolicies ?? 0) > 0 || s.insured > 0, icon: 'contract', link: '/espace/contrats' },
    ];
  });

  protected readonly progress = computed(() => {
    const steps = this.steps();
    return Math.round((steps.filter((s) => s.done).length / steps.length) * 100);
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(false);
    this.propertyApi.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
        this.loadDossier(list);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }

  /** Quotes / policies / claims still come from the mock APIs (other microservices come later). */
  private loadDossier(list: Propriete[]): void {
    const ownerId = this.auth.user()?.id ?? 0;
    forkJoin({
      quotes: list.length
        ? forkJoin(list.map((p) => this.pricingApi.listByProperty(p.idPropriete))).pipe(
            catchError(() => of([])),
          )
        : of([]),
      policies: this.policyApi.listByOwner(ownerId).pipe(catchError(() => of([]))),
      claims: this.claimsApi.listByOwner(ownerId).pipe(catchError(() => of([]))),
    }).subscribe(({ quotes, policies, claims }) =>
      this.dossier.set({
        validQuotes: quotes.flat().filter((q) => q.status === 'VALID').length,
        activePolicies: policies.filter((p) => p.status === 'ACTIVE').length,
        openClaims: claims.filter((c) => !['PAID', 'REJECTED', 'DISMISSED'].includes(c.status)).length,
      }),
    );
  }
}
