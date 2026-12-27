import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { RouterLink } from '@angular/router';
import { ClaimsApi } from '@core/api/claims.api';
import { AuthService } from '@core/auth/auth.service';
import { Claim } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { normalize } from '../properties/property.helpers';
import { ClaimDetailData, ClaimDetailDialog } from './claim-detail.dialog';
import { ClaimFormDialog } from './claim-form.dialog';
import { injectIsClaimsAdmin } from './claims-access';
import {
  ORIGIN_META,
  STATUS_GROUPS,
  STATUS_META,
  STEPS,
  StatusGroup,
  httpMessage,
  stepOf,
} from './claim.helpers';

type SortKey = 'recent' | 'incident' | 'montant-desc' | 'montant-asc';
type Layout = 'grid' | 'list';

/** MS4 — "Mes sinistres": list, search / filters, declaration and detail of a claim. */
@Component({
  selector: 'app-claims-page',
  imports: [
    DatePipe,
    DecimalPipe,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    RouterLink,
    PageHeader,
  ],
  templateUrl: './claims.page.html',
  // Same look as "Mes propriétés": its stylesheet is reused, claims.page.scss only adds the extras.
  styleUrls: ['../properties/properties.page.scss', './claims.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClaimsPage {
  private readonly api = inject(ClaimsApi);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly notify = inject(NotifyService);

  /** Shows the "Gestion des sinistres" button (expert / admin). */
  protected readonly isAdmin = injectIsClaimsAdmin();

  protected readonly statusMeta = STATUS_META;
  protected readonly originMeta = ORIGIN_META;
  protected readonly steps = STEPS;
  protected readonly stepOf = stepOf;
  protected readonly skeletons = [1, 2, 3, 4, 5, 6];
  protected readonly groupFilters: { value: StatusGroup; label: string }[] = [
    { value: 'ALL', label: 'Tous' },
    { value: 'OPEN', label: 'En cours' },
    { value: 'ACCEPTED', label: 'Acceptés' },
    { value: 'CLOSED', label: 'Refusés / classés' },
  ];
  protected readonly sortOptions: { value: SortKey; label: string }[] = [
    { value: 'recent', label: 'Plus récents' },
    { value: 'incident', label: 'Date du sinistre' },
    { value: 'montant-desc', label: 'Dommages : décroissants' },
    { value: 'montant-asc', label: 'Dommages : croissants' },
  ];

  protected readonly items = signal<Claim[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal(false);

  /** Pre-claim being confirmed or dismissed: its buttons are disabled meanwhile. */
  protected readonly answeringId = signal<number | null>(null);

  protected readonly query = signal('');
  protected readonly group = signal<StatusGroup>('ALL');
  protected readonly sort = signal<SortKey>('recent');
  protected readonly layout = signal<Layout>('grid');

  protected readonly stats = computed(() => {
    const list = this.items();
    return {
      count: list.length,
      open: list.filter((c) => STATUS_GROUPS.OPEN.includes(c.status)).length,
      estimated: list.reduce((sum, c) => sum + (c.estimatedDamage ?? 0), 0),
      paid: list.reduce((sum, c) => sum + (c.paidAmount ?? 0), 0),
    };
  });

  protected readonly counts = computed<Record<StatusGroup, number>>(() => {
    const list = this.items();
    return {
      ALL: list.length,
      OPEN: list.filter((c) => STATUS_GROUPS.OPEN.includes(c.status)).length,
      ACCEPTED: list.filter((c) => STATUS_GROUPS.ACCEPTED.includes(c.status)).length,
      CLOSED: list.filter((c) => STATUS_GROUPS.CLOSED.includes(c.status)).length,
    };
  });

  protected readonly hasFilters = computed(
    () => this.query().trim() !== '' || this.group() !== 'ALL',
  );

  protected readonly visible = computed(() => {
    const q = normalize(this.query());
    const group = this.group();
    const filtered = this.items().filter((c) => {
      if (group !== 'ALL' && !STATUS_GROUPS[group].includes(c.status)) return false;
      if (!q) return true;
      const haystack = normalize(
        [c.claimNumber, c.zoneId ?? '', `contrat ${c.policyId}`, STATUS_META[c.status].label].join(
          ' ',
        ),
      );
      return haystack.includes(q);
    });
    return [...filtered].sort(this.comparator(this.sort()));
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    const owner = this.auth.user();
    if (!owner) return;
    this.loading.set(true);
    this.loadError.set(false);
    this.api.listByOwner(owner.id).subscribe({
      next: (list) => {
        this.items.set(list);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.loadError.set(true);
      },
    });
  }

  protected onSearch(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  protected onSort(event: Event): void {
    this.sort.set((event.target as HTMLSelectElement).value as SortKey);
  }

  protected resetFilters(): void {
    this.query.set('');
    this.group.set('ALL');
  }

  protected declare(): void {
    this.dialog
      .open<ClaimFormDialog, undefined, Claim>(ClaimFormDialog, {
        width: '960px',
        maxWidth: '96vw',
        autoFocus: 'first-tabbable',
      })
      .afterClosed()
      .subscribe((created) => {
        if (!created) return;
        this.items.update((list) => [created, ...list]);
        if (created.status === 'PENDING_CHECK') {
          this.notify.info(
            'Sinistre enregistré : la vérification de votre contrat se fera automatiquement.',
          );
        } else {
          this.notify.success(`Sinistre ${created.claimNumber} déclaré.`);
        }
      });
  }

  /** Answer to a claim opened by a flood alert: damage (confirm) or no damage (dismiss). */
  protected answerPreClaim(claim: Claim, damaged: boolean): void {
    const question = damaged
      ? `Confirmer que votre logement a subi des dégâts (sinistre ${claim.claimNumber}) ?`
      : `Confirmer que vous n'avez aucun dégât ? Le sinistre ${claim.claimNumber} sera classé sans suite.`;
    if (!confirm(question)) return;

    this.answeringId.set(claim.id);
    const request = damaged
      ? this.api.confirmPreClaim(claim.id)
      : this.api.dismissPreClaim(claim.id);
    request.subscribe({
      next: (updated) => {
        this.answeringId.set(null);
        this.items.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
        this.notify.success(
          damaged
            ? `Sinistre ${updated.claimNumber} confirmé : un expert va l'examiner.`
            : `Sinistre ${updated.claimNumber} classé sans suite.`,
        );
      },
      error: (err: unknown) => {
        this.answeringId.set(null);
        this.notify.error(httpMessage(err, "Votre réponse n'a pas pu être enregistrée."));
        this.load(); // e.g. 409: the insurer has already handled this claim
      },
    });
  }

  protected open(claim: Claim): void {
    this.dialog.open<ClaimDetailDialog, ClaimDetailData>(ClaimDetailDialog, {
      data: { claim },
      width: '760px',
      maxWidth: '96vw',
    });
  }

  private comparator(key: SortKey): (a: Claim, b: Claim) => number {
    switch (key) {
      case 'incident':
        return (a, b) => b.incidentDate.localeCompare(a.incidentDate);
      case 'montant-desc':
        return (a, b) => (b.estimatedDamage ?? 0) - (a.estimatedDamage ?? 0);
      case 'montant-asc':
        return (a, b) => (a.estimatedDamage ?? 0) - (b.estimatedDamage ?? 0);
      default:
        return (a, b) => b.id - a.id;
    }
  }
}
