import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { POLICY_TRANSITIONS, PolicyApi } from '@core/api/policy.api';
import { Policy, PolicyPatch, PolicyStatus } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import {
  ReadableError,
  STATUS_ACTIONS,
  STATUS_FILTERS,
  STATUS_META,
  readError,
} from './policy.helpers';

type StatusFilter = PolicyStatus | 'ALL';

const AMOUNT_MAX = 999_999_999_999.99;

/**
 * MS2 — administration (ADMIN only, route guarded and checked again by the backend):
 * every policy, edit premium / coverage limit / deductible, validate / refuse / cancel.
 */
@Component({
  selector: 'app-policies-admin-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    RouterLink,
    PageHeader,
    TndPipe,
  ],
  template: `
    <app-page-header
      eyebrow="Administration"
      title="Toutes les polices"
      subtitle="Validez, refusez ou annulez les contrats et ajustez prime, plafond et franchise."
    >
      <a mat-stroked-button routerLink="..">
        <mat-icon>arrow_back</mat-icon>
        Mes contrats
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

    @if (actionError(); as e) {
      <div class="alert" role="alert">
        <mat-icon>error</mat-icon>
        <div>
          {{ e.message }}
          @if (e.fieldErrors.length) {
            <ul>
              @for (f of e.fieldErrors; track $index) {
                <li>{{ f.field }} : {{ f.message }}</li>
              }
            </ul>
          }
        </div>
      </div>
    }

    @if (loading()) {
      <p class="gr-muted" aria-busy="true">Chargement des polices…</p>
    } @else if (loadError(); as message) {
      <section class="state" role="alert">
        <mat-icon>cloud_off</mat-icon>
        <h2>Impossible de charger les polices</h2>
        <p class="gr-muted">{{ message }}</p>
        <button mat-flat-button class="gr-btn-accent" type="button" (click)="load()">
          Réessayer
        </button>
      </section>
    } @else if (visible().length === 0) {
      <section class="state"><h2>Aucune police pour ce statut</h2></section>
    } @else {
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Contrat</th>
              <th>Propriétaire</th>
              <th>Statut</th>
              <th class="num">Prime</th>
              <th class="num">Plafond</th>
              <th class="num">Franchise</th>
              <th>Période</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (p of visible(); track p.id) {
              <tr>
                <td>
                  <a class="link" [routerLink]="['..', p.id]">{{ p.policyNumber }}</a>
                </td>
                <td>n° {{ p.proprietaireId }}</td>
                <td>
                  <span class="badge" [attr.data-tone]="meta[p.status].tone">
                    <mat-icon>{{ meta[p.status].icon }}</mat-icon>{{ meta[p.status].label }}
                  </span>
                </td>
                <td class="num">{{ p.annualPremium | tnd }}</td>
                <td class="num">{{ p.coverageLimit | tnd }}</td>
                <td class="num">{{ p.deductible | tnd }}</td>
                <td>
                  {{ p.startDate | date: 'dd/MM/yyyy' }} → {{ p.endDate | date: 'dd/MM/yyyy' }}
                </td>
                <td>
                  <div class="actions">
                    @for (target of transitions[p.status]; track target) {
                      <button
                        mat-stroked-button
                        type="button"
                        [disabled]="busyId() === p.id"
                        (click)="changeStatus(p, target)"
                      >
                        <mat-icon>{{ actions[target]?.icon }}</mat-icon>
                        {{ actions[target]?.label }}
                      </button>
                    }
                    @if (transitions[p.status].length) {
                      <button
                        mat-button
                        type="button"
                        [disabled]="busyId() === p.id"
                        (click)="toggleEdit(p)"
                      >
                        <mat-icon>edit</mat-icon>
                        {{ editingId() === p.id ? 'Fermer' : 'Modifier' }}
                      </button>
                    } @else {
                      <span class="gr-muted">Statut terminal</span>
                    }
                  </div>
                </td>
              </tr>
              @if (editingId() === p.id) {
                <tr class="edit-row">
                  <td colspan="8">
                    <form
                      class="inline-form"
                      [formGroup]="form"
                      (ngSubmit)="saveAmounts(p)"
                      novalidate
                    >
                      <mat-form-field>
                        <mat-label>Prime annuelle (TND)</mat-label>
                        <input matInput type="number" formControlName="annualPremium" step="0.01" />
                        <mat-error>{{ err(form.controls.annualPremium) }}</mat-error>
                      </mat-form-field>
                      <mat-form-field>
                        <mat-label>Plafond (TND)</mat-label>
                        <input matInput type="number" formControlName="coverageLimit" step="0.01" />
                        <mat-error>{{ err(form.controls.coverageLimit) }}</mat-error>
                      </mat-form-field>
                      <mat-form-field>
                        <mat-label>Franchise (TND)</mat-label>
                        <input matInput type="number" formControlName="deductible" step="0.01" />
                        <mat-error>{{ err(form.controls.deductible) }}</mat-error>
                      </mat-form-field>
                      <button
                        mat-flat-button
                        class="gr-btn-accent"
                        type="submit"
                        [disabled]="busyId() === p.id"
                      >
                        <mat-icon>save</mat-icon>
                        Enregistrer
                      </button>
                    </form>
                  </td>
                </tr>
              }
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styleUrl: './policies.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesAdminPage {
  private readonly api = inject(PolicyApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly notify = inject(NotifyService);

  protected readonly filters = STATUS_FILTERS;
  protected readonly meta = STATUS_META;
  protected readonly actions = STATUS_ACTIONS;
  protected readonly transitions = POLICY_TRANSITIONS;

  protected readonly items = signal<Policy[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<ReadableError | null>(null);
  protected readonly status = signal<StatusFilter>('ALL');
  protected readonly editingId = signal<number | null>(null);
  protected readonly busyId = signal<number | null>(null);

  protected readonly form = this.fb.group({
    annualPremium: [0, [Validators.required, Validators.min(0.01), Validators.max(AMOUNT_MAX)]],
    coverageLimit: [0, [Validators.required, Validators.min(0.01), Validators.max(AMOUNT_MAX)]],
    deductible: [0, [Validators.required, Validators.min(0), Validators.max(AMOUNT_MAX)]],
  });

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
    this.loading.set(true);
    this.loadError.set(null);
    this.api.list().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loadError.set(readError(e, 'Erreur inattendue.').message);
        this.loading.set(false);
      },
    });
  }

  protected toggleEdit(p: Policy): void {
    if (this.editingId() === p.id) {
      this.editingId.set(null);
      return;
    }
    this.form.reset({
      annualPremium: p.annualPremium,
      coverageLimit: p.coverageLimit,
      deductible: p.deductible,
    });
    this.editingId.set(p.id);
  }

  protected err(control: AbstractControl): string {
    if (control.hasError('required')) return 'Obligatoire.';
    if (control.hasError('min'))
      return control === this.form.controls.deductible ? 'Positif ou nul.' : 'Strictement positif.';
    if (control.hasError('max')) return 'Montant trop élevé.';
    return '';
  }

  protected saveAmounts(p: Policy): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.send(p, this.form.getRawValue(), 'Montants mis à jour.');
  }

  protected changeStatus(p: Policy, target: PolicyStatus): void {
    const label = STATUS_ACTIONS[target]?.label.toLowerCase() ?? target;
    if (!confirm(`Confirmer : ${label} le contrat ${p.policyNumber} ?`)) return;
    this.send(
      p,
      { status: target },
      `Contrat ${p.policyNumber} : ${STATUS_META[target].label.toLowerCase()}.`,
    );
  }

  private send(p: Policy, patch: PolicyPatch, success: string): void {
    this.busyId.set(p.id);
    this.actionError.set(null);
    this.api.update(p.id, patch).subscribe({
      next: (updated) => {
        this.items.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
        this.busyId.set(null);
        this.editingId.set(null);
        this.notify.success(success);
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.actionError.set(readError(e, "La modification n'a pas pu être enregistrée."));
      },
    });
  }
}
