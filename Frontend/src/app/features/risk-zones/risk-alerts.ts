import { DatePipe, PercentPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RiskApi } from '@core/api/risk.api';
import { RiskAlert, RiskAlertOutcome, RiskAlertStats, RiskZone } from '@core/models';
import { forkJoin } from 'rxjs';
import {
  LEVEL_META,
  LEVEL_TONE,
  OUTCOME_META,
  riskErrorMessage,
  utcDate,
} from './risk-zone.helpers';

type Filter = 'ALL' | RiskAlertOutcome;

/** Alerts issued by MS5 (read only) and how many were confirmed by a real claim. ADMIN only. */
@Component({
  selector: 'app-risk-alerts',
  imports: [DatePipe, PercentPipe, MatButtonModule, MatIconModule],
  template: `
    <section class="panel" aria-labelledby="alerts-title">
      <h2 id="alerts-title">Alertes envoyées</h2>
      @if (error(); as message) {
        <p class="alert" role="alert">{{ message }}</p>
        <button mat-stroked-button type="button" (click)="load()">Réessayer</button>
      } @else if (stats(); as s) {
        <dl class="facts">
          <div>
            <dt>Total</dt>
            <dd>{{ s.total }}</dd>
          </div>
          <div>
            <dt>Confirmées par un sinistre</dt>
            <dd>{{ s.confirmed }}</dd>
          </div>
          <div>
            <dt>Fausses alertes</dt>
            <dd>{{ s.false_alarm }}</dd>
          </div>
          <div>
            <dt>Taux de confirmation</dt>
            <dd>
              {{ s.precision === null ? 'Pas encore connu' : (s.precision | percent: '1.0-0') }}
            </dd>
          </div>
        </dl>
      } @else {
        <p aria-busy="true">Chargement des alertes…</p>
      }
    </section>

    @if (!error() && stats()) {
      @if (rows().length === 0) {
        <section class="state">
          <h2>Aucune alerte</h2>
          <p>Une alerte est envoyée après deux évaluations orange ou rouge de suite.</p>
        </section>
      } @else {
        <div class="chips" role="group" aria-label="Filtrer les alertes">
          @for (f of filters; track f.value) {
            <button
              type="button"
              class="chip"
              [class.active]="filter() === f.value"
              [attr.aria-pressed]="filter() === f.value"
              (click)="filter.set(f.value)"
            >
              {{ f.label }}
            </button>
          }
        </div>
        @if (visible().length === 0) {
          <section class="state"><h2>Aucune alerte pour ce filtre</h2></section>
        } @else {
          <div class="table-wrap">
            <table>
              <caption class="cdk-visually-hidden">
                Alertes, de la plus récente à la plus ancienne
              </caption>
              <thead>
                <tr>
                  <th scope="col">Zone</th>
                  <th scope="col">Niveau</th>
                  <th scope="col" class="num">Probabilité</th>
                  <th scope="col">Début</th>
                  <th scope="col">Fin</th>
                  <th scope="col">Suite donnée</th>
                </tr>
              </thead>
              <tbody>
                @for (a of visible(); track a.id) {
                  <tr>
                    <td>
                      <strong>{{ a.zoneName }}</strong>
                    </td>
                    <td>
                      <span class="badge" [attr.data-tone]="levelTone[a.level]">
                        {{ levelMeta[a.level].label }}
                      </span>
                    </td>
                    <td class="num">{{ a.probability | percent: '1.0-0' }}</td>
                    <td>{{ a.from | date: 'dd/MM/yyyy HH:mm' }}</td>
                    <td>{{ a.to | date: 'dd/MM/yyyy HH:mm' }}</td>
                    <td>
                      <span class="badge" [attr.data-tone]="outcomeMeta[a.outcome].tone">
                        <mat-icon aria-hidden="true">{{ outcomeMeta[a.outcome].icon }}</mat-icon>{{
                          outcomeMeta[a.outcome].label
                        }}
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
    }
  `,
  styleUrl: '../policies/policies.scss',
  styles: `
    .badge[data-tone='muted'] {
      background: var(--gr-cream-deep);
      color: var(--gr-ink-muted);
    }
    .chips {
      margin-top: var(--gr-space-4);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RiskAlerts {
  private readonly api = inject(RiskApi);

  /** To show the name of each zone. */
  readonly zones = input.required<readonly RiskZone[]>();

  protected readonly levelMeta = LEVEL_META;
  protected readonly levelTone = LEVEL_TONE;
  protected readonly outcomeMeta = OUTCOME_META;
  protected readonly filters: readonly { value: Filter; label: string }[] = [
    { value: 'ALL', label: 'Toutes' },
    { value: 'PENDING', label: 'En attente' },
    { value: 'CONFIRMED', label: 'Confirmées' },
    { value: 'FALSE_ALARM', label: 'Fausses alertes' },
  ];

  private readonly alerts = signal<RiskAlert[]>([]);
  protected readonly stats = signal<RiskAlertStats | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly filter = signal<Filter>('ALL');

  protected readonly rows = computed(() =>
    this.alerts().map((a) => ({
      ...a,
      zoneName: this.zones().find((z) => z.id === a.zone_id)?.name ?? a.zone_id,
      from: utcDate(a.valid_from),
      to: utcDate(a.valid_to),
    })),
  );

  protected readonly visible = computed(() => {
    const filter = this.filter();
    return this.rows().filter((a) => filter === 'ALL' || a.outcome === filter);
  });

  constructor() {
    this.load();
  }

  load(): void {
    this.error.set(null);
    forkJoin({ alerts: this.api.listAlerts(), stats: this.api.alertStats() }).subscribe({
      next: ({ alerts, stats }) => {
        this.alerts.set(alerts);
        this.stats.set(stats);
      },
      error: (err: unknown) => this.error.set(riskErrorMessage(err)),
    });
  }
}
