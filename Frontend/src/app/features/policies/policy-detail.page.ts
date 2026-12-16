import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input, signal, effect } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PolicyApi } from '@core/api/policy.api';
import { AuthService } from '@core/auth/auth.service';
import { Policy } from '@core/models';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { STATUS_META, readError } from './policy.helpers';

/** MS2 — detail of one policy: coverage, status, period and active alerts. */
@Component({
  selector: 'app-policy-detail-page',
  imports: [DatePipe, MatButtonModule, MatIconModule, RouterLink, PageHeader, TndPipe],
  template: `
    <app-page-header
      eyebrow="Mes contrats"
      [title]="policy()?.policyNumber ?? 'Contrat'"
      subtitle="Garantie inondation de votre logement."
    >
      <a mat-stroked-button routerLink="..">
        <mat-icon>arrow_back</mat-icon>
        Mes contrats
      </a>
      @if (auth.isAdmin()) {
        <a mat-stroked-button routerLink="../admin">
          <mat-icon>admin_panel_settings</mat-icon>
          Administrer
        </a>
      }
    </app-page-header>

    @if (loading()) {
      <p class="gr-muted" aria-busy="true">Chargement du contrat…</p>
    } @else if (error(); as message) {
      <section class="state" role="alert">
        <mat-icon>error</mat-icon>
        <h2>Contrat indisponible</h2>
        <p class="gr-muted">{{ message }}</p>
      </section>
    } @else if (policy(); as p) {
      <section class="panel">
        <h2>
          Statut
          <span class="badge" [attr.data-tone]="meta[p.status].tone">
            <mat-icon>{{ meta[p.status].icon }}</mat-icon>{{ meta[p.status].label }}
          </span>
        </h2>
        <dl class="facts">
          <div>
            <dt>Période</dt>
            <dd>{{ p.startDate | date: 'dd/MM/yyyy' }} → {{ p.endDate | date: 'dd/MM/yyyy' }}</dd>
          </div>
          <div>
            <dt>Risque couvert</dt>
            <dd>Inondation ({{ p.hazard }})</dd>
          </div>
          <div>
            <dt>Zone</dt>
            <dd>{{ p.zoneId }}</dd>
          </div>
          <div>
            <dt>Logement</dt>
            <dd>n° {{ p.proprieteId }}</dd>
          </div>
          <div>
            <dt>Devis</dt>
            <dd>n° {{ p.quoteId }}</dd>
          </div>
        </dl>
      </section>

      <section class="panel">
        <h2>Couverture</h2>
        <dl class="facts">
          <div>
            <dt>Valeur assurée</dt>
            <dd>{{ p.insuredValue | tnd }}</dd>
          </div>
          <div>
            <dt>Plafond de garantie</dt>
            <dd>{{ p.coverageLimit | tnd }}</dd>
          </div>
          <div>
            <dt>Franchise</dt>
            <dd>{{ p.deductible | tnd }}</dd>
          </div>
          <div>
            <dt>Prime annuelle</dt>
            <dd>{{ p.annualPremium | tnd }}</dd>
          </div>
        </dl>
      </section>

      <section class="panel">
        <h2>Alertes actives</h2>
        @if (p.alertFlags?.length) {
          @for (a of p.alertFlags; track a.alertId) {
            <div class="alert" [class.alert--warning]="a.level === 'ORANGE'">
              <mat-icon>flood</mat-icon>
              <span>
                Alerte {{ a.level === 'RED' ? 'rouge' : 'orange' }} ({{ a.alertId }}) signalée le
                {{ a.flaggedAt | date: 'dd/MM/yyyy HH:mm' }}, valable jusqu'au
                {{ a.validTo | date: 'dd/MM/yyyy HH:mm' }}.
              </span>
            </div>
          }
        } @else {
          <p class="gr-muted">Aucune alerte d'inondation en cours pour ce contrat.</p>
        }
      </section>
    }
  `,
  styleUrl: './policies.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicyDetailPage {
  private readonly api = inject(PolicyApi);
  protected readonly auth = inject(AuthService);

  /** Route parameter (withComponentInputBinding). */
  readonly id = input.required<string>();

  protected readonly meta = STATUS_META;
  protected readonly policy = signal<Policy | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  constructor() {
    effect(() => this.load(Number(this.id())));
  }

  private load(id: number): void {
    this.loading.set(true);
    this.error.set(null);
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('Identifiant de contrat invalide.');
      this.loading.set(false);
      return;
    }
    this.api.get(id).subscribe({
      next: (p) => {
        this.policy.set(p);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(readError(e, 'Erreur inattendue.').message);
        this.loading.set(false);
      },
    });
  }
}
