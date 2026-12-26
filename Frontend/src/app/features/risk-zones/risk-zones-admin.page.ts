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
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { RiskApi } from '@core/api/risk.api';
import { RiskEvaluation, RiskZone, WeatherSimulationRequest } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { scoreLevel } from '../quotes/quote.helpers';
import { DeleteZoneDialog } from './delete-zone.dialog';
import { RiskAlerts } from './risk-alerts';
import {
  LEVEL_META,
  LEVEL_TONE,
  isWarning,
  riskErrorMessage,
  simulationErrorMessage,
} from './risk-zone.helpers';
import { ZoneFormData, ZoneFormDialog } from './zone-form.dialog';

/**
 * MS5 — "Gestion des zones" (ADMIN): every zone (creation, edition, deletion), the rain
 * simulation used for the demo, and the alerts already issued (risk-alerts.ts).
 */
@Component({
  selector: 'app-risk-zones-admin-page',
  imports: [
    DecimalPipe,
    PercentPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    RouterLink,
    PageHeader,
    RiskAlerts,
  ],
  templateUrl: './risk-zones-admin.page.html',
  // Same look as the other admin pages.
  styleUrls: ['../policies/policies.scss', './risk-zones-admin.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskZonesAdminPage {
  private readonly api = inject(RiskApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotifyService);
  private readonly alerts = viewChild(RiskAlerts);
  private readonly simulationEl = viewChild<ElementRef<HTMLElement>>('simulation');

  protected readonly levelMeta = LEVEL_META;
  protected readonly levelTone = LEVEL_TONE;
  protected readonly scoreLevel = scoreLevel;
  protected readonly isWarning = isWarning;

  protected readonly zones = signal<RiskZone[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);

  /** Simulation waiting for the administrator's confirmation. */
  protected readonly pending = signal<WeatherSimulationRequest | null>(null);
  protected readonly running = signal(false);
  protected readonly simulationError = signal<string | null>(null);
  protected readonly result = signal<RiskEvaluation | null>(null);

  protected readonly form = this.fb.group({
    zoneId: ['', Validators.required],
    rainMm: [120, [Validators.required, Validators.min(1), Validators.max(1000)]],
    hoursAhead: [
      1,
      [Validators.required, Validators.min(1), Validators.max(24), Validators.pattern(/^\d+$/)],
    ],
  });

  /** Highest probability first, then highest score. */
  protected readonly sorted = computed(() =>
    [...this.zones()].sort(
      (a, b) => b.last_probability - a.last_probability || b.zone_score - a.zone_score,
    ),
  );

  protected readonly stats = computed(() => {
    const zones = this.zones();
    return {
      count: zones.length,
      warnings: zones.filter((z) => isWarning(z.last_level)).length,
      averageScore: zones.length
        ? zones.reduce((sum, z) => sum + z.zone_score, 0) / zones.length
        : 0,
      claimsPaid: zones.reduce((sum, z) => sum + z.claims_paid_total, 0),
    };
  });

  protected readonly pendingZone = computed(() => this.zoneOf(this.pending()?.zoneId));
  protected readonly resultZone = computed(() => this.zoneOf(this.result()?.zone_id));

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.refresh(() => this.loading.set(false));
  }

  protected choose(zone: RiskZone): void {
    this.form.controls.zoneId.setValue(zone.id);
    this.pending.set(null);
    this.simulationEl()?.nativeElement.scrollIntoView({ block: 'start' });
  }

  /** Creates a zone, or edits the given one. */
  protected openForm(zone?: RiskZone): void {
    this.dialog
      .open<ZoneFormDialog, ZoneFormData, RiskZone>(ZoneFormDialog, {
        data: { zone, others: this.zones().filter((z) => z.id !== zone?.id) },
        width: '720px',
        maxWidth: '96vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((saved) => {
        if (!saved) return;
        this.notify.success(
          zone
            ? `${saved.name} est modifiée. Score : ${saved.zone_score}/100.`
            : `${saved.name} est créée (${saved.id}). Score : ${saved.zone_score}/100.`,
        );
        this.refresh();
      });
  }

  protected remove(zone: RiskZone): void {
    this.dialog
      .open<DeleteZoneDialog, RiskZone, boolean>(DeleteZoneDialog, {
        data: zone,
        width: '520px',
        maxWidth: '96vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((deleted) => {
        if (!deleted) return;
        this.notify.success(`${zone.name} est supprimée.`);
        if (this.form.controls.zoneId.value === zone.id) this.form.controls.zoneId.setValue('');
        this.pending.set(null);
        this.result.set(null);
        this.refresh();
        this.alerts()?.load();
      });
  }

  protected ask(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.simulationError.set(null);
    this.result.set(null);
    this.pending.set(this.form.getRawValue());
  }

  protected confirm(): void {
    const request = this.pending();
    if (!request || this.running()) return;
    this.running.set(true);
    this.api.simulateRain(request).subscribe({
      next: (evaluation) => {
        this.result.set(evaluation);
        this.endSimulation();
        this.refresh();
        this.alerts()?.load();
      },
      error: (err: unknown) => {
        this.simulationError.set(simulationErrorMessage(err));
        this.endSimulation();
      },
    });
  }

  private endSimulation(): void {
    this.running.set(false);
    this.pending.set(null);
  }

  private refresh(done?: () => void): void {
    this.api.listZones().subscribe({
      next: (zones) => {
        this.zones.set(zones);
        done?.();
      },
      error: (err: unknown) => {
        this.loadError.set(riskErrorMessage(err));
        done?.();
      },
    });
  }

  private zoneOf(id: string | undefined): RiskZone | undefined {
    return this.zones().find((z) => z.id === id);
  }
}
