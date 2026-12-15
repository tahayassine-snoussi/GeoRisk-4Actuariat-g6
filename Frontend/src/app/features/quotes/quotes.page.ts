import { DatePipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { PricingApi } from '@core/api/pricing.api';
import { PropertyApi } from '@core/api/property.api';
import { Propriete, Quote, QuoteStatus } from '@core/models';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { PageHeader } from '@shared/ui/page-header/page-header';
import { forkJoin, map, of, switchMap } from 'rxjs';
import {
  SCORE_LABEL,
  STATUS_META,
  daysLeft,
  quoteErrorMessage,
  scoreLevel,
  sortQuotes,
  zoneLabel,
} from './quote.helpers';

/** One property of the owner with its quotes. */
interface PropertyQuotes {
  propriete: Propriete;
  quotes: Quote[];
}

type StatusFilter = QuoteStatus | 'ALL';

/**
 * MS3 — "Mes devis": the quotes of every property of the logged-in owner.
 * Properties come from MS1 (GET /api/proprietes), quotes from MS3 (GET /api/quotes?proprieteId=).
 * TODO(feature): "Demander un devis" form, once MS3 computes the premium itself.
 */
@Component({
  selector: 'app-quotes-page',
  imports: [DatePipe, DecimalPipe, MatButtonModule, MatIconModule, RouterLink, PageHeader, TndPipe],
  templateUrl: './quotes.page.html',
  styleUrls: ['./quote-ui.scss', './quotes.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuotesPage {
  private readonly pricingApi = inject(PricingApi);
  private readonly propertyApi = inject(PropertyApi);

  protected readonly statusMeta = STATUS_META;
  protected readonly scoreLabel = SCORE_LABEL;
  protected readonly scoreLevel = scoreLevel;
  protected readonly daysLeft = daysLeft;
  protected readonly zoneLabel = zoneLabel;
  protected readonly skeletons = [1, 2, 3];
  protected readonly filters: { value: StatusFilter; label: string }[] = [
    { value: 'ALL', label: 'Tous' },
    { value: 'VALID', label: 'Valides' },
    { value: 'ACCEPTED', label: 'Acceptés' },
    { value: 'EXPIRED', label: 'Expirés' },
  ];

  protected readonly groups = signal<PropertyQuotes[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly status = signal<StatusFilter>('ALL');

  private readonly allQuotes = computed(() => this.groups().flatMap((g) => g.quotes));

  protected readonly stats = computed(() => {
    const valid = this.allQuotes().filter((q) => q.status === 'VALID');
    return {
      total: this.allQuotes().length,
      valid: valid.length,
      validPremium: valid.reduce((sum, q) => sum + q.annualPremium, 0),
      accepted: this.allQuotes().filter((q) => q.status === 'ACCEPTED').length,
    };
  });

  protected readonly counts = computed<Record<StatusFilter, number>>(() => {
    const list = this.allQuotes();
    return {
      ALL: list.length,
      VALID: list.filter((q) => q.status === 'VALID').length,
      ACCEPTED: list.filter((q) => q.status === 'ACCEPTED').length,
      EXPIRED: list.filter((q) => q.status === 'EXPIRED').length,
    };
  });

  /** With a filter, properties without a matching quote are hidden. */
  protected readonly visibleGroups = computed(() => {
    const status = this.status();
    if (status === 'ALL') return this.groups();
    return this.groups()
      .map((g) => ({ ...g, quotes: g.quotes.filter((q) => q.status === status) }))
      .filter((g) => g.quotes.length > 0);
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.propertyApi
      .list()
      .pipe(
        switchMap((proprietes) =>
          proprietes.length
            ? forkJoin(
                proprietes.map((propriete) =>
                  this.pricingApi
                    .listByProperty(propriete.idPropriete)
                    .pipe(map((quotes) => ({ propriete, quotes: sortQuotes(quotes) }))),
                ),
              )
            : of([]),
        ),
      )
      .subscribe({
        next: (groups) => {
          this.groups.set(groups);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(quoteErrorMessage(err, 'Impossible de charger vos devis.'));
          this.loading.set(false);
        },
      });
  }
}
