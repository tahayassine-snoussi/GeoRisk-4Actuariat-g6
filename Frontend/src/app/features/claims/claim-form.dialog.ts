import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ClaimsApi } from '@core/api/claims.api';
import { PolicyApi } from '@core/api/policy.api';
import { AuthService } from '@core/auth/auth.service';
import { Claim, ClaimDraft, Policy } from '@core/models';
import { errorMessage } from '@shared/forms/form-validation';
import { httpMessage, todayIso } from './claim.helpers';

/** Same upper bound for both sides; the backend only requires a positive amount. */
export const DAMAGE_MAX = 10_000_000;

const notInFuture = (control: AbstractControl): ValidationErrors | null => {
  const v = control.value as string;
  return v && v > todayIso() ? { future: true } : null;
};

const integer = (control: AbstractControl): ValidationErrors | null => {
  const v = control.value as number | null;
  return v === null || v === undefined || Number.isInteger(v) ? null : { integer: true };
};

/**
 * Declaration of a claim. It calls the API itself and closes with the created claim.
 * The backend checks the policy with policy-service (existence, ACTIVE, coverage period).
 */
@Component({
  selector: 'app-claim-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatProgressSpinnerModule,
    DatePipe,
    DecimalPipe,
  ],
  templateUrl: './claim-form.dialog.html',
  // Same look as the property form: its stylesheet is reused, claim-form.dialog.scss adds the extras.
  styleUrls: ['../properties/property-form.dialog.scss', './claim-form.dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClaimFormDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ClaimsApi);
  private readonly policyApi = inject(PolicyApi);
  private readonly auth = inject(AuthService);
  private readonly ref = inject<MatDialogRef<ClaimFormDialog, Claim>>(MatDialogRef);

  protected readonly today = todayIso();
  protected readonly damageMax = DAMAGE_MAX;

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly loadingPolicies = signal(true);
  /** Active policies of the owner. Empty = the number is typed by hand. */
  protected readonly policies = signal<Policy[]>([]);

  protected readonly form = this.fb.group({
    policyId: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      integer,
    ]),
    incidentDate: [this.today, [Validators.required, notInFuture]],
    estimatedDamage: this.fb.control<number | null>(null, [
      Validators.required,
      Validators.min(1),
      Validators.max(DAMAGE_MAX),
    ]),
  });

  private readonly policyId = toSignal(this.form.controls.policyId.valueChanges, {
    initialValue: this.form.controls.policyId.value,
  });

  /** Policy chosen in the list (null when typed by hand or not chosen yet). */
  protected readonly selected = computed(
    () => this.policies().find((p) => p.id === this.policyId()) ?? null,
  );

  constructor() {
    const owner = this.auth.user();
    if (!owner) {
      this.loadingPolicies.set(false);
      return;
    }
    this.policyApi.listByOwner(owner.id).subscribe({
      next: (list) => {
        const active = list.filter((p) => p.status === 'ACTIVE');
        this.policies.set(active);
        if (active.length === 1) this.form.controls.policyId.setValue(active[0].id);
        this.loadingPolicies.set(false);
      },
      error: () => this.loadingPolicies.set(false), // fallback: number typed by hand
    });
  }

  protected fieldError(control: AbstractControl | null): string {
    const errors = control?.errors;
    if (!errors) return '';
    if (errors['future']) return 'La date ne peut pas être dans le futur.';
    if (errors['min']) return `Minimum : ${Number(errors['min'].min).toLocaleString('fr-FR')}.`;
    if (errors['max']) return `Maximum : ${Number(errors['max'].max).toLocaleString('fr-FR')}.`;
    if (errors['integer']) return 'Nombre entier attendu.';
    return errorMessage(control);
  }

  protected submit(): void {
    this.error.set(null);
    const owner = this.auth.user();
    if (this.form.invalid || !owner) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const draft: ClaimDraft = {
      policyId: v.policyId ?? 0,
      proprietaireId: owner.id,
      zoneId: this.selected()?.zoneId ?? null,
      incidentDate: v.incidentDate,
      estimatedDamage: v.estimatedDamage ?? 0,
    };

    this.saving.set(true);
    this.ref.disableClose = true;
    this.api.declare(draft).subscribe({
      next: (created) => this.ref.close(created),
      error: (e: unknown) => {
        this.saving.set(false);
        this.ref.disableClose = false;
        this.error.set(httpMessage(e, 'Déclaration impossible pour le moment.'));
      },
    });
  }
}
