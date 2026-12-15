import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { PricingApi } from '@core/api/pricing.api';
import { PropertyApi } from '@core/api/property.api';
import { Propriete, Quote } from '@core/models';
import { NotifyService } from '@core/notifications/notify.service';
import { TndPipe } from '@shared/pipes/tnd.pipe';
import { catchError, map, of, switchMap } from 'rxjs';
import {
  SCORE_LABEL,
  STATUS_META,
  daysLeft,
  loading,
  quoteErrorMessage,
  ratePerMille,
  scoreLevel,
  zoneLabel,
} from './quote.helpers';

/**
 * MS3 — detail of one quote: premium breakdown, zone score, validity, deletion.
 * Route: /espace/devis/:id (the id comes in through withComponentInputBinding).
 */
@Component({
  selector: 'app-quote-detail-page',
  imports: [DatePipe, DecimalPipe, MatButtonModule, MatIconModule, RouterLink, TndPipe],
  templateUrl: './quote-detail.page.html',
  styleUrls: ['./quote-ui.scss', './quote-detail.page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class QuoteDetailPage {
  private readonly pricingApi = inject(PricingApi);
  private readonly propertyApi = inject(PropertyApi);
  private readonly notify = inject(NotifyService);
  private readonly router = inject(Router);

  /** Route parameter `:id`. */
  readonly id = input.required<string>();

  protected readonly statusMeta = STATUS_META;
  protected readonly scoreLabel = SCORE_LABEL;
  protected readonly scoreLevel = scoreLevel;
  protected readonly zoneLabel = zoneLabel;

  protected readonly quote = signal<Quote | null>(null);
  protected readonly propriete = signal<Propriete | null>(null);
  protected readonly loadingPage = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly confirming = signal(false);
  protected readonly deleting = signal(false);

  protected readonly figures = computed(() => {
    const q = this.quote();
    if (!q) return null;
    return {
      loading: loading(q),
      rate: ratePerMille(q),
      daysLeft: daysLeft(q.validUntil),
    };
  });

  constructor() {
    effect(() => {
      const id = Number(this.id());
      untracked(() => this.load(id));
    });
  }

  protected load(id = Number(this.id())): void {
    this.loadingPage.set(true);
    this.error.set(null);
    this.confirming.set(false);
    if (!Number.isInteger(id) || id <= 0) {
      this.error.set('Ce devis est introuvable.');
      this.loadingPage.set(false);
      return;
    }
    this.pricingApi
      .get(id)
      .pipe(
        // The property is a bonus: the quote is shown even if MS1 does not answer.
        switchMap((quote) =>
          this.propertyApi.get(quote.proprieteId).pipe(
            catchError(() => of(null)),
            map((propriete) => ({ quote, propriete })),
          ),
        ),
      )
      .subscribe({
        next: ({ quote, propriete }) => {
          this.quote.set(quote);
          this.propriete.set(propriete);
          this.loadingPage.set(false);
        },
        error: (err: unknown) => {
          this.error.set(quoteErrorMessage(err, 'Impossible de charger ce devis.'));
          this.loadingPage.set(false);
        },
      });
  }

  protected remove(): void {
    const quote = this.quote();
    if (!quote) return;
    this.deleting.set(true);
    this.pricingApi.remove(quote.id).subscribe({
      next: () => {
        this.notify.success(`Devis n° ${quote.id} supprimé.`);
        void this.router.navigateByUrl('/espace/devis');
      },
      error: (err: unknown) => {
        this.deleting.set(false);
        this.confirming.set(false);
        this.notify.error(quoteErrorMessage(err, 'La suppression a échoué.'));
      },
    });
  }
}
