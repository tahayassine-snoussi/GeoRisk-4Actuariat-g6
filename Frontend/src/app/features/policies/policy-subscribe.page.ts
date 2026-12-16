import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { PolicyApi } from '@core/api/policy.api';
import { PropertyApi } from '@core/api/property.api';
import { AuthService } from '@core/auth/auth.service';
import { Propriete, Quote } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { PolicyQuoteLookup } from './policy-access';
import { ReadableError, isoDate, readError } from './policy.helpers';

/** Same bound as @Digits(integer = 12, fraction = 2) on the backend. */
const AMOUNT_MAX = 999_999_999_999.99;

/** endDate must be strictly after startDate (backend: isEndDateAfterStartDate). */
const endAfterStart = (group: AbstractControl): ValidationErrors | null => {
  const start = group.get('startDate')?.value as string;
  const end = group.get('endDate')?.value as string;
  return start && end && end <= start ? { endBeforeStart: true } : null;
};

/**
 * MS2 — subscription: the owner picks one of his properties (MS1), then one of its valid quotes (MS3).
 * The form is pre-filled from the quote and sent as POST /api/policies/proposals (status PROPOSED).
 * Query parameters ?proprieteId=&quoteId= pre-select a quote (link from a future "Mes devis" page).
 */
@Component({
  selector: 'app-policy-subscribe-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    RouterLink,
    PageHeader,
    TndPipe,
  ],
  template: `
    <app-page-header
      eyebrow="Mes contrats"
      title="Souscrire un contrat"
      subtitle="Choisissez un logement et l'un de ses devis valides : la demande de contrat est pré-remplie."
    >
      <a mat-stroked-button routerLink="..">
        <mat-icon>arrow_back</mat-icon>
        Mes contrats
      </a>
    </app-page-header>

    <section class="panel">
      <h2>1. Logement</h2>
      @if (properties().length === 0) {
        <p class="gr-muted">
          {{
            loadingProperties()
              ? 'Chargement de vos logements…'
              : "Vous n'avez encore aucun logement."
          }}
        </p>
      } @else {
        <label>
          <span class="visually-hidden">Logement</span>
          <select [value]="selectedPropertyId() ?? ''" (change)="onProperty($event)">
            <option value="" disabled>Choisir un logement…</option>
            @for (p of properties(); track p.idPropriete) {
              <option [value]="p.idPropriete">
                {{ p.adresse }}, {{ p.ville }} (n° {{ p.idPropriete }})
              </option>
            }
          </select>
        </label>
      }
    </section>

    @if (selectedPropertyId()) {
      <section class="panel">
        <h2>2. Devis</h2>
        @if (loadingQuotes()) {
          <p class="gr-muted">Chargement des devis…</p>
        } @else if (quotesError(); as message) {
          <div class="alert" role="alert">
            <mat-icon>error</mat-icon><span>{{ message }}</span>
          </div>
        } @else if (quotes().length === 0) {
          <p class="gr-muted">Aucun devis pour ce logement.</p>
        } @else {
          <ul class="quotes">
            @for (q of quotes(); track q.id) {
              <li>
                <button
                  type="button"
                  class="quote"
                  [class.active]="selectedQuote()?.id === q.id"
                  [disabled]="q.status !== 'VALID'"
                  (click)="pick(q)"
                >
                  <span class="gr-muted"
                    >Devis n° {{ q.id }} · {{ q.status === 'VALID' ? 'valide' : q.status }}</span
                  >
                  <strong>{{ q.annualPremium | tnd }} / an</strong>
                  <span>Valeur assurée {{ q.insuredValue | tnd }}</span>
                  <span>Franchise {{ q.deductible | tnd }}</span>
                  <span class="gr-muted"
                    >Zone {{ q.zone.zoneId }} · valable jusqu'au
                    {{ q.validUntil | date: 'dd/MM/yyyy' }}</span
                  >
                </button>
              </li>
            }
          </ul>
        }
      </section>
    }

    @if (selectedQuote()) {
      <section class="panel">
        <h2>3. Demande de contrat</h2>
        <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
          @if (error(); as e) {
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

          <div class="form-grid">
            <mat-form-field>
              <mat-label>Valeur assurée (TND)</mat-label>
              <input matInput type="number" formControlName="insuredValue" readonly />
              <mat-error>{{ err(form.controls.insuredValue) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Prime annuelle (TND)</mat-label>
              <input matInput type="number" formControlName="annualPremium" readonly />
              <mat-error>{{ err(form.controls.annualPremium) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Franchise (TND)</mat-label>
              <input matInput type="number" formControlName="deductible" readonly />
              <mat-error>{{ err(form.controls.deductible) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Plafond de garantie (TND)</mat-label>
              <input
                matInput
                type="number"
                formControlName="coverageLimit"
                min="0.01"
                step="0.01"
              />
              <mat-error>{{ err(form.controls.coverageLimit) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Date de début</mat-label>
              <input matInput type="date" formControlName="startDate" />
              <mat-error>{{ err(form.controls.startDate) }}</mat-error>
            </mat-form-field>
            <mat-form-field>
              <mat-label>Date de fin</mat-label>
              <input matInput type="date" formControlName="endDate" />
              <mat-error>{{ err(form.controls.endDate) }}</mat-error>
            </mat-form-field>
          </div>
          @if (form.hasError('endBeforeStart') && (form.dirty || submitted())) {
            <div class="alert" role="alert">
              <mat-icon>event_busy</mat-icon>
              <span>La date de fin doit être postérieure à la date de début.</span>
            </div>
          }
          <p class="gr-muted">
            Risque couvert : inondation · zone {{ form.controls.zoneId.value }} · logement n°
            {{ form.controls.proprieteId.value }} · devis n° {{ form.controls.quoteId.value }}
          </p>
          <div class="actions">
            <button mat-flat-button class="gr-btn-accent" type="submit" [disabled]="saving()">
              @if (saving()) {
                <mat-spinner diameter="20" />
              } @else {
                Envoyer la demande
              }
            </button>
          </div>
        </form>
      </section>
    }
  `,
  styleUrl: './policies.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PolicySubscribePage {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly propertyApi = inject(PropertyApi);
  private readonly quotesLookup = inject(PolicyQuoteLookup);
  private readonly policyApi = inject(PolicyApi);
  private readonly auth = inject(AuthService);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly properties = signal<Propriete[]>([]);
  protected readonly loadingProperties = signal(true);
  protected readonly selectedPropertyId = signal<number | null>(null);
  protected readonly quotes = signal<Quote[]>([]);
  protected readonly loadingQuotes = signal(false);
  protected readonly quotesError = signal<string | null>(null);
  protected readonly selectedQuote = signal<Quote | null>(null);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<ReadableError | null>(null);

  private readonly amount = [Validators.required, Validators.min(0.01), Validators.max(AMOUNT_MAX)];

  protected readonly form = this.fb.group(
    {
      proprieteId: [0, [Validators.required, Validators.min(1)]],
      quoteId: [0, [Validators.required, Validators.min(1)]],
      zoneId: ['', [Validators.required, Validators.maxLength(50)]],
      insuredValue: [0, this.amount],
      annualPremium: [0, this.amount],
      coverageLimit: [0, this.amount],
      deductible: [0, [Validators.required, Validators.min(0), Validators.max(AMOUNT_MAX)]],
      startDate: ['', Validators.required],
      endDate: ['', Validators.required],
    },
    { validators: endAfterStart },
  );

  private readonly wanted = computed(() => {
    const q = this.route.snapshot.queryParamMap;
    return {
      proprieteId: Number(q.get('proprieteId')) || null,
      quoteId: Number(q.get('quoteId')) || null,
    };
  });

  constructor() {
    this.propertyApi.list().subscribe({
      next: (list) => {
        this.properties.set(list);
        this.loadingProperties.set(false);
        const wanted = this.wanted().proprieteId;
        if (wanted && list.some((p) => p.idPropriete === wanted)) this.selectProperty(wanted);
      },
      error: () => this.loadingProperties.set(false),
    });
  }

  protected onProperty(event: Event): void {
    this.selectProperty(Number((event.target as HTMLSelectElement).value));
  }

  protected pick(quote: Quote): void {
    const today = new Date();
    const nextYear = new Date(today);
    nextYear.setFullYear(today.getFullYear() + 1);
    const property = this.properties().find((p) => p.idPropriete === quote.proprieteId);
    this.selectedQuote.set(quote);
    this.error.set(null);
    this.submitted.set(false);
    this.form.reset({
      proprieteId: quote.proprieteId,
      quoteId: quote.id,
      zoneId: quote.zone?.zoneId ?? property?.zoneId ?? '',
      insuredValue: quote.insuredValue,
      annualPremium: quote.annualPremium,
      // Default coverage limit = insured value (editable)
      coverageLimit: quote.insuredValue,
      deductible: quote.deductible,
      startDate: isoDate(today),
      endDate: isoDate(nextYear),
    });
  }

  protected err(control: AbstractControl): string {
    if (!control.errors) return '';
    if (control.hasError('required')) return 'Ce champ est obligatoire.';
    if (control.hasError('min')) return 'Le montant doit être strictement positif.';
    if (control.hasError('max')) return 'Montant trop élevé.';
    return 'Valeur invalide.';
  }

  protected submit(): void {
    this.submitted.set(true);
    this.form.markAllAsTouched();
    const ownerId = this.auth.user()?.id;
    if (this.form.invalid || !ownerId) {
      if (!ownerId)
        this.error.set({
          message: 'Profil propriétaire introuvable : reconnectez-vous.',
          fieldErrors: [],
        });
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    const v = this.form.getRawValue();
    this.policyApi.createProposal({ ...v, proprietaireId: ownerId, hazard: 'FLOOD' }).subscribe({
      next: (policy) => {
        this.saving.set(false);
        this.notify.success(`Demande envoyée : contrat ${policy.policyNumber} proposé.`);
        void this.router.navigate(['..', policy.id], { relativeTo: this.route });
      },
      error: (e: unknown) => {
        this.saving.set(false);
        this.error.set(readError(e, "La demande n'a pas pu être envoyée."));
      },
    });
  }

  private selectProperty(id: number): void {
    this.selectedPropertyId.set(id);
    this.selectedQuote.set(null);
    this.quotes.set([]);
    this.quotesError.set(null);
    this.loadingQuotes.set(true);
    this.quotesLookup.listByProperty(id).subscribe({
      next: (list) => {
        this.quotes.set(list);
        this.loadingQuotes.set(false);
        const wanted = list.find((q) => q.id === this.wanted().quoteId && q.status === 'VALID');
        if (wanted) this.pick(wanted);
      },
      error: (e: unknown) => {
        this.quotesError.set(
          readError(e, 'Impossible de charger les devis de ce logement.').message,
        );
        this.loadingQuotes.set(false);
      },
    });
  }
}
