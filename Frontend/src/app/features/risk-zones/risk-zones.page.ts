import { DecimalPipe, PercentPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PropertyApi } from '@core/api/property.api';
import { RiskApi } from '@core/api/risk.api';
import { Propriete, RiskZone } from '@core/models';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { catchError, forkJoin, of } from 'rxjs';
import { injectIsAdmin } from '../policies/policy-access';
import { SCORE_LABEL, scoreLevel } from '../quotes/quote.helpers';
import { LEVEL_META, isWarning, riskErrorMessage } from './risk-zone.helpers';
import { ZoneMap } from './zone-map';

interface ZoneRow {
  zone: RiskZone;
  /** Properties of the logged-in owner located in this zone. */
  proprietes: Propriete[];
}

/**
 * MS5 — "Zones à risque" (owner view): map, list and detail of the zones.
 * Zones come from MS5 (GET /api/zones), properties from MS1 (GET /api/proprietes).
 * Administrators also get a link to "Gestion des zones" (risk-zones-admin.page.ts).
 */
@Component({
  selector: 'app-risk-zones-page',
  imports: [
    DecimalPipe,
    PercentPipe,
    MatButtonModule,
    MatIconModule,
    RouterLink,
    PageHeader,
    ZoneMap,
  ],
  templateUrl: './risk-zones.page.html',
  styleUrls: ['../quotes/quote-ui.scss', './risk-zones.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskZonesPage {
  private readonly riskApi = inject(RiskApi);
  private readonly propertyApi = inject(PropertyApi);
  private readonly zoneMap = viewChild(ZoneMap);
  private readonly layout = viewChild<ElementRef<HTMLElement>>('layout');

  protected readonly isAdmin = injectIsAdmin();
  protected readonly levelMeta = LEVEL_META;
  protected readonly scoreLabel = SCORE_LABEL;
  protected readonly scoreLevel = scoreLevel;
  protected readonly isWarning = isWarning;

  protected readonly zones = signal<RiskZone[]>([]);
  protected readonly proprietes = signal<Propriete[]>([]);
  /** MS1 did not answer: the map still works, without the user's properties. */
  protected readonly proprietesFailed = signal(false);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly selectedId = signal<string | null>(null);

  /** The user's zones first, then the highest score. */
  protected readonly rows = computed<ZoneRow[]>(() =>
    this.zones()
      .map((zone) => ({
        zone,
        proprietes: this.proprietes().filter((p) => p.zoneId === zone.id),
      }))
      .sort(
        (a, b) =>
          Number(b.proprietes.length > 0) - Number(a.proprietes.length > 0) ||
          b.zone.zone_score - a.zone.zone_score,
      ),
  );

  protected readonly ownedIds = computed<ReadonlySet<string>>(
    () =>
      new Set(
        this.rows()
          .filter((r) => r.proprietes.length)
          .map((r) => r.zone.id),
      ),
  );

  /** The user's zones in orange or red, red first. */
  protected readonly warnings = computed(() =>
    this.rows()
      .filter((r) => r.proprietes.length && isWarning(r.zone.last_level))
      .sort((a, b) => Number(b.zone.last_level === 'RED') - Number(a.zone.last_level === 'RED')),
  );

  protected readonly selected = computed(
    () => this.rows().find((r) => r.zone.id === this.selectedId()) ?? null,
  );

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.proprietesFailed.set(false);
    forkJoin({
      zones: this.riskApi.listZones(),
      proprietes: this.propertyApi.list().pipe(
        catchError(() => {
          this.proprietesFailed.set(true);
          return of<Propriete[]>([]);
        }),
      ),
    }).subscribe({
      next: ({ zones, proprietes }) => {
        this.zones.set(zones);
        this.proprietes.set(proprietes);
        this.selectedId.set((this.warnings()[0] ?? this.rows()[0])?.zone.id ?? null);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(riskErrorMessage(err));
        this.loading.set(false);
      },
    });
  }

  /** From the banner or the list: zoom in, because the zones around Tunis overlap on the full map. */
  protected showZone(id: string): void {
    this.selectedId.set(id);
    this.zoneMap()?.focus(new Set([id]));
    this.layout()?.nativeElement.scrollIntoView({ block: 'start' });
  }

  protected showAll(): void {
    this.zoneMap()?.fitAll();
  }

  protected showMine(): void {
    this.zoneMap()?.focus(this.ownedIds());
  }
}
