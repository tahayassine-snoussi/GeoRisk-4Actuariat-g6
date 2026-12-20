import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ClaimsApi } from '@core/api/claims.api';
import { Claim, DamageCause, Expertise, ExpertiseDraft } from '@core/models';
import { Observable } from 'rxjs';
import { CAUSE_LABEL, httpMessage, todayIso } from './claim.helpers';

export interface ExpertiseFormData {
  claim: Claim;
}

/** Closes with the saved expertise, or with null when it was deleted. Undefined = cancelled. */
export interface ExpertiseFormResult {
  expertise: Expertise | null;
}

const DAMAGE_MAX = 999_999_999_999.99;

/**
 * Expert report of a claim: create, update or delete it.
 * One expertise per claim at most (the backend answers 409 otherwise).
 */
@Component({
  selector: 'app-expertise-form-dialog',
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
  templateUrl: './expertise-form.dialog.html',
  // Same look as the other forms: the property form stylesheet is reused.
  styleUrls: ['../properties/property-form.dialog.scss', './expertise-form.dialog.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpertiseFormDialog {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly api = inject(ClaimsApi);
  private readonly ref =
    inject<MatDialogRef<ExpertiseFormDialog, ExpertiseFormResult>>(MatDialogRef);
  protected readonly data = inject<ExpertiseFormData>(MAT_DIALOG_DATA);

  protected readonly existing = this.data.claim.expertise;
  protected readonly causes = Object.entries(CAUSE_LABEL) as [DamageCause, string][];
  protected readonly today = todayIso();

  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    expertId: [this.existing?.expertId ?? '', [Validators.maxLength(50)]],
    visitDate: [this.existing?.visitDate ?? this.today],
    cause: [this.existing?.cause ?? ('FLOOD' as DamageCause), [Validators.required]],
    assessedDamage: this.fb.control<number | null>(this.existing?.assessedDamage ?? null, [
      Validators.required,
      Validators.min(0),
      Validators.max(DAMAGE_MAX),
    ]),
    findings: [this.existing?.findings ?? '', [Validators.maxLength(2000)]],
  });

  protected err(control: AbstractControl): string {
    if (control.hasError('required')) return 'Obligatoire.';
    if (control.hasError('min')) return 'Positif ou nul.';
    if (control.hasError('max')) return 'Montant trop élevé.';
    if (control.hasError('maxlength')) {
      return `${control.getError('maxlength').requiredLength} caractères maximum.`;
    }
    return '';
  }

  protected submit(): void {
    this.error.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const draft: ExpertiseDraft = {
      expertId: v.expertId.trim() || null,
      visitDate: v.visitDate || null,
      cause: v.cause,
      assessedDamage: v.assessedDamage,
      findings: v.findings.trim() || null,
    };
    const call: Observable<Expertise> = this.existing
      ? this.api.updateExpertise(this.existing.id, draft)
      : this.api.createExpertise(this.data.claim.id, draft);
    this.run(call, (expertise) => this.ref.close({ expertise }));
  }

  protected remove(): void {
    if (!this.existing) return;
    if (!confirm(`Supprimer l'expertise du sinistre ${this.data.claim.claimNumber} ?`)) return;
    this.run(this.api.removeExpertise(this.existing.id), () => this.ref.close({ expertise: null }));
  }

  private run<T>(call: Observable<T>, done: (value: T) => void): void {
    this.saving.set(true);
    this.ref.disableClose = true;
    call.subscribe({
      next: done,
      error: (e: unknown) => {
        this.saving.set(false);
        this.ref.disableClose = false;
        this.error.set(httpMessage(e, "L'expertise n'a pas pu être enregistrée."));
      },
    });
  }
}
