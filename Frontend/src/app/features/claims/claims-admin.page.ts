import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '@core/api/claims.api';
import { Claim, ClaimStatus } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { normalize } from '../properties/property.helpers';
import {
  ADMIN_ACTIONS,
  ADMIN_FILTERS,
  AdminAction,
  AdminFilter,
  ORIGIN_META,
  STATUS_META,
  httpMessage,
  nowLocalIso,
  suggestedIndemnity,
} from './claim.helpers';
import {
  ExpertiseFormData,
  ExpertiseFormDialog,
  ExpertiseFormResult,
} from './expertise-form.dialog';

/** What the inline form under a row is used for. */
type EditMode = 'edit' | 'accept' | 'reject' | 'pay';

const AMOUNT_MAX = 999_999_999_999.99;

/**
 * MS4 — "Gestion des sinistres" (expert / admin): every claim, its life cycle
 * (confirm, expertise, accept / refuse, pay, dismiss), its amounts, its expertise and its deletion.
 */
@Component({
  selector: 'app-claims-admin-page',
  imports: [
    DatePipe,
    DecimalPipe,
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTooltipModule,
    RouterLink,
    PageHeader,
  ],
  templateUrl: './claims-admin.page.html',
  // Same look as the policy admin page: its stylesheet is reused, this file adds the claim tones.
  styleUrls: ['../policies/policies.scss', './claims-admin.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClaimsAdminPage {
  private readonly api = inject(ClaimsApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotifyService);

  protected readonly filters = ADMIN_FILTERS;
  protected readonly statusMeta = STATUS_META;
  protected readonly originMeta = ORIGIN_META;
  protected readonly adminActions = ADMIN_ACTIONS;
  protected readonly suggested = suggestedIndemnity;

  protected readonly items = signal<Claim[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly filter = signal<AdminFilter>('ALL');
  protected readonly query = signal('');
  protected readonly busyId = signal<number | null>(null);
  protected readonly rechecking = signal(false);

  /** Row whose inline form is open, and what for. */
  protected readonly editing = signal<{ id: number; mode: EditMode } | null>(null);

  protected readonly form = this.fb.group({
    estimatedDamage: this.fb.control<number | null>(null),
    approvedAmount: this.fb.control<number | null>(null),
    paidAmount: this.fb.control<number | null>(null),
    rejectionReason: this.fb.control(''),
  });

  protected readonly counts = computed(() => {
    const list = this.items();
    const counts = {} as Record<AdminFilter, number>;
    for (const f of ADMIN_FILTERS) {
      counts[f.value] = f.statuses
        ? list.filter((c) => f.statuses!.includes(c.status)).length
        : list.length;
    }
    return counts;
  });

  protected readonly pendingCount = computed(
    () => this.items().filter((c) => c.status === 'PENDING_CHECK').length,
  );

  protected readonly visible = computed(() => {
    const statuses = ADMIN_FILTERS.find((f) => f.value === this.filter())?.statuses ?? null;
    const q = normalize(this.query());
    return this.items().filter((c) => {
      if (statuses && !statuses.includes(c.status)) return false;
      if (!q) return true;
      return normalize(
        [
          c.claimNumber,
          `contrat ${c.policyId}`,
          `proprietaire ${c.proprietaireId}`,
          c.zoneId ?? '',
        ].join(' '),
      ).includes(q);
    });
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.api.listAll().subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: (e: unknown) => {
        this.loadError.set(httpMessage(e, 'Erreur inattendue.'));
        this.loading.set(false);
      },
    });
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  // ------------------------------------------------------------------ life cycle

  protected run(c: Claim, action: AdminAction): void {
    if (action.kind === 'direct') {
      const label = STATUS_META[action.target].label.toLowerCase();
      if (!confirm(`Passer le sinistre ${c.claimNumber} au statut « ${label} » ?`)) return;
      this.save({ ...c, status: action.target }, `Sinistre ${c.claimNumber} : ${label}.`);
      return;
    }
    this.open(c, action.kind);
  }

  /** Accept / refuse need the expert's report first. */
  protected needsExpertise(c: Claim, action: AdminAction): boolean {
    return (action.kind === 'accept' || action.kind === 'reject') && !c.expertise;
  }

  protected open(c: Claim, mode: EditMode): void {
    const current = this.editing();
    if (current?.id === c.id && current.mode === mode) {
      this.editing.set(null);
      return;
    }
    const controls = this.form.controls;
    this.form.reset({
      estimatedDamage: c.estimatedDamage,
      approvedAmount:
        mode === 'accept' ? (c.approvedAmount ?? suggestedIndemnity(c)) : c.approvedAmount,
      paidAmount: mode === 'pay' ? (c.paidAmount ?? c.approvedAmount) : c.paidAmount,
      rejectionReason: c.rejectionReason ?? '',
    });

    const amount = (required: boolean): ValidatorFn[] => [
      ...(required ? [Validators.required] : []),
      Validators.min(required ? 0.01 : 0),
      Validators.max(AMOUNT_MAX),
    ];
    controls.estimatedDamage.setValidators(mode === 'edit' ? amount(true) : []);
    controls.approvedAmount.setValidators(amount(mode === 'accept'));
    controls.paidAmount.setValidators(amount(mode === 'pay'));
    controls.rejectionReason.setValidators([
      ...(mode === 'reject' ? [Validators.required] : []),
      Validators.maxLength(500),
    ]);
    Object.values(controls).forEach((ctrl) => ctrl.updateValueAndValidity());

    this.actionError.set(null);
    this.editing.set({ id: c.id, mode });
  }

  protected submit(c: Claim): void {
    const editing = this.editing();
    if (!editing) return;
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    const reason = v.rejectionReason.trim() || null;

    switch (editing.mode) {
      case 'accept':
        this.save(
          { ...c, status: 'ACCEPTED', approvedAmount: v.approvedAmount, rejectionReason: null },
          `Sinistre ${c.claimNumber} accepté.`,
        );
        break;
      case 'reject':
        this.save(
          { ...c, status: 'REJECTED', rejectionReason: reason },
          `Sinistre ${c.claimNumber} refusé.`,
        );
        break;
      case 'pay':
        this.save(
          { ...c, status: 'PAID', paidAmount: v.paidAmount, paidAt: nowLocalIso() },
          `Indemnisation du sinistre ${c.claimNumber} enregistrée.`,
        );
        break;
      default:
        this.save(
          {
            ...c,
            estimatedDamage: v.estimatedDamage ?? c.estimatedDamage,
            approvedAmount: v.approvedAmount,
            paidAmount: v.paidAmount,
            rejectionReason: reason,
          },
          `Sinistre ${c.claimNumber} modifié.`,
        );
    }
  }

  protected err(control: AbstractControl): string {
    if (control.hasError('required')) return 'Obligatoire.';
    if (control.hasError('min')) return 'Montant trop petit.';
    if (control.hasError('max')) return 'Montant trop élevé.';
    if (control.hasError('maxlength')) return '500 caractères maximum.';
    return '';
  }

  private save(claim: Claim, success: string): void {
    this.busyId.set(claim.id);
    this.actionError.set(null);
    this.api.update(claim).subscribe({
      next: (updated) => {
        this.replace(updated);
        this.busyId.set(null);
        this.editing.set(null);
        this.notify.success(success);
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.actionError.set(httpMessage(e, "La modification n'a pas pu être enregistrée."));
      },
    });
  }

  // ------------------------------------------------------------------ expertise / delete / recheck

  protected openExpertise(c: Claim): void {
    this.dialog
      .open<ExpertiseFormDialog, ExpertiseFormData, ExpertiseFormResult>(ExpertiseFormDialog, {
        data: { claim: c },
        width: '720px',
        maxWidth: '96vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((result) => {
        if (!result) return;
        this.replace({ ...c, expertise: result.expertise });
        this.notify.success(
          result.expertise
            ? `Expertise du sinistre ${c.claimNumber} enregistrée.`
            : `Expertise du sinistre ${c.claimNumber} supprimée.`,
        );
      });
  }

  protected remove(c: Claim): void {
    const extra = c.expertise ? ' Son expertise sera aussi supprimée.' : '';
    if (!confirm(`Supprimer définitivement le sinistre ${c.claimNumber} ?${extra}`)) return;
    this.busyId.set(c.id);
    this.actionError.set(null);
    this.api.remove(c.id).subscribe({
      next: () => {
        this.items.update((list) => list.filter((x) => x.id !== c.id));
        this.busyId.set(null);
        this.notify.success(`Sinistre ${c.claimNumber} supprimé.`);
      },
      error: (e: unknown) => {
        this.busyId.set(null);
        this.actionError.set(httpMessage(e, 'La suppression a échoué.'));
      },
    });
  }

  protected recheck(): void {
    this.rechecking.set(true);
    this.actionError.set(null);
    this.api.recheckPending().subscribe({
      next: (updated) => {
        this.rechecking.set(false);
        this.notify.success(
          updated > 0
            ? `${updated} sinistre(s) revérifié(s) auprès du service des contrats.`
            : 'Aucun sinistre mis à jour (service des contrats encore indisponible ?).',
        );
        this.load();
      },
      error: (e: unknown) => {
        this.rechecking.set(false);
        this.actionError.set(httpMessage(e, 'La revérification a échoué.'));
      },
    });
  }

  protected isEditing(c: Claim, mode?: EditMode): boolean {
    const e = this.editing();
    return e?.id === c.id && (mode === undefined || e.mode === mode);
  }

  protected statusLabel(s: ClaimStatus): string {
    return STATUS_META[s].label;
  }

  private replace(updated: Claim): void {
    this.items.update((list) => list.map((x) => (x.id === updated.id ? updated : x)));
  }
}
