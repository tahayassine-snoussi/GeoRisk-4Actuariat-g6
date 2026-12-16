import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PolicyApi } from '@core/api/policy.api';
import { AuthService } from '@core/auth/auth.service';
import { Policy, PolicyStatus } from '@core/models';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { injectIsAdmin } from './policy-access';
import { STATUS_FILTERS, STATUS_META, readError } from './policy.helpers';

type StatusFilter = PolicyStatus | 'ALL';

/** MS2 — "Mes contrats": policies of the logged-in owner, filterable by status. */
@Component({
  selector: 'app-policies-list-page',
  imports: [DatePipe, MatButtonModule, MatIconModule, RouterLink, PageHeader, TndPipe],
  template: `
    <app-page-header
      eyebrow="Mes contrats"
      title="Mes polices"
      subtitle="Vos contrats d'assurance habitation contre le risque d'inondation."
    >
      @if (isAdmin()) {
        <a mat-stroked-button routerLink="admin">
          <mat-icon>admin_panel_settings</mat-icon>
          Administration
        </a>
      }
      <a mat-flat-button class="gr-btn-accent" routerLink="souscrire">
        <mat-icon>add</mat-icon>
        Souscrire un contrat
      </a>
    </app-page-header>

    <div class="chips" role="group" aria-label="Filtrer par statut">
      @for (f of filters; track f.value) {
        <button
          type="button"
          class="chip"
          [class.active]="status() === f.value"
          [attr.aria-pressed]="status() === f.value"
          (click)="status.set(f.value)"
        >
          {{ f.label }}
          <span class="chip__count">{{ counts()[f.value] }}</span>
        </button>
      }
    </div>

    @if (loading()) {
      <p class="gr-muted" aria-busy="true">Chargement de vos contrats…</p>
    } @else if (error(); as message) {
      <section class="state" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <h2>Impossible de charger vos contrats</h2>
        <p class="gr-muted">{{ message }}</p>
        <button mat-flat-button class="gr-btn-accent" type="button" (click)="load()">
          <mat-icon>refresh</mat-icon>
          Réessayer
        </button>
      </section>
    } @else if (visible().length === 0) {
      <section class="state">
        <mat-icon>contract</mat-icon>
        <h2>
          {{
            items().length ? 'Aucun contrat pour ce statut' : "Vous n'avez pas encore de contrat"
          }}
        </h2>
        <p class="gr-muted">Souscrivez un contrat à partir d'un devis de l'un de vos logements.</p>
      </section>
    } @else {
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Contrat</th>
              <th>Statut</th>
              <th>Zone</th>
              <th class="num">Prime annuelle</th>
              <th class="num">Plafond</th>
              <th>Période</th>
              <th>Alertes</th>
            </tr>
          </thead>
          <tbody>
            @for (p of visible(); track p.id) {
              <tr>
                <td>
                  <a class="link" [routerLink]="[p.id]">{{ p.policyNumber }}</a>
                </td>
                <td>
                  <span class="badge" [attr.data-tone]="meta[p.status].tone">
                    <mat-icon>{{ meta[p.status].icon }}</mat-icon>{{ meta[p.status].label }}
                  </span>
                </td>
                <td>{{ p.zoneId }}</td>
                <td class="num">{{ p.annualPremium | tnd }}</td>
                <td class="num">{{ p.coverageLimit | tnd }}</td>
                <td>
                  {{ p.startDate | date: 'dd/MM/yyyy' }} → {{ p.endDate | date: 'dd/MM/yyyy' }}
                </td>
                <td>
                  @if (p.alertFlags?.length) {
                    <span class="badge" data-tone="red"
                      ><mat-icon>flood</mat-icon>{{ p.alertFlags.length }}</span
                    >
                  } @else {
                    <span class="gr-muted">—</span>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styleUrl: './policies.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesListPage {
  private readonly api = inject(PolicyApi);
  private readonly auth = inject(AuthService);
  protected readonly isAdmin = injectIsAdmin();

  protected readonly filters = STATUS_FILTERS;
  protected readonly meta = STATUS_META;
  protected readonly items = signal<Policy[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly status = signal<StatusFilter>('ALL');

  protected readonly visible = computed(() => {
    const s = this.status();
    return s === 'ALL' ? this.items() : this.items().filter((p) => p.status === s);
  });

  protected readonly counts = computed(() => {
    const counts = { ALL: this.items().length } as Record<StatusFilter, number>;
    for (const f of STATUS_FILTERS) {
      if (f.value !== 'ALL')
        counts[f.value] = this.items().filter((p) => p.status === f.value).length;
    }
    return counts;
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    const ownerId = this.auth.user()?.id;
    this.loading.set(true);
    this.error.set(null);
    // The backend does not check ownership yet: the owner filter is sent explicitly.
    this.api.list({ proprietaireId: ownerId }).subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.error.set(readError(e, 'Erreur inattendue.').message);
        this.loading.set(false);
      },
    });
  }
}
