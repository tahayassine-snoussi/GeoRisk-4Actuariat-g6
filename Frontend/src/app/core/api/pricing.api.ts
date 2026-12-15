import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_QUOTES, MOCK_ZONE_SCORES } from '../mock/mock-data';
import { isoDaysFromNow, mockResponder } from '../mock/mock-utils';
import { Quote, QuoteDraft, ZoneRiskCache } from '../models';
import { rejectDegraded } from './degraded';

/**
 * MS3 — pricing-service, through the gateway (API_ROUTES.pricing).
 * Existing backend routes (QuoteRestController, ZoneRiskCacheRestController):
 *   GET    /api/quotes?proprieteId={id}  -> quotes of one property
 *   GET    /api/quotes/{id}              -> 404 when unknown
 *   POST   /api/quotes                   -> 201, status VALID, valid 30 days, 404 when the zone is unknown
 *   PUT    /api/quotes/{id}              -> 409 when the quote is not VALID
 *   DELETE /api/quotes/{id}              -> 204, 409 when the quote is ACCEPTED
 *   GET    /api/zone-scores              -> cached zone scores
 *
 * TODO(security): MS3 does not check yet that the quote belongs to the logged-in owner.
 * TODO(feature): a quote becomes ACCEPTED when MS2 issues the policy (event policy.issued):
 *   there is no "accept" endpoint on purpose.
 */
export abstract class PricingApi {
  abstract listByProperty(proprieteId: number): Observable<Quote[]>;
  abstract get(id: number): Observable<Quote>;
  abstract create(draft: QuoteDraft): Observable<Quote>;
  abstract update(id: number, draft: QuoteDraft): Observable<Quote>;
  abstract remove(id: number): Observable<void>;
  abstract listZoneScores(): Observable<ZoneRiskCache[]>;
}

/** Real implementation: HTTP calls to the gateway (the auth interceptor adds the token). */
@Injectable()
export class HttpPricingApi extends PricingApi {
  private readonly http = inject(HttpClient);
  private readonly base = API_ROUTES.pricing.quotes;

  listByProperty(proprieteId: number): Observable<Quote[]> {
    return this.http.get<Quote[]>(this.base, { params: { proprieteId } }).pipe(rejectDegraded());
  }

  get(id: number): Observable<Quote> {
    return this.http.get<Quote>(`${this.base}/${id}`).pipe(rejectDegraded());
  }

  create(draft: QuoteDraft): Observable<Quote> {
    return this.http.post<Quote>(this.base, draft).pipe(rejectDegraded());
  }

  update(id: number, draft: QuoteDraft): Observable<Quote> {
    return this.http.put<Quote>(`${this.base}/${id}`, draft).pipe(rejectDegraded());
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`).pipe(rejectDegraded());
  }

  listZoneScores(): Observable<ZoneRiskCache[]> {
    return this.http.get<ZoneRiskCache[]>(API_ROUTES.pricing.zoneScores).pipe(rejectDegraded());
  }
}

/** In-memory mock that follows the same business rules as QuoteServiceImpl. */
@Injectable()
export class MockPricingApi extends PricingApi {
  private readonly respond = mockResponder();
  private quotes: Quote[] = structuredClone(MOCK_QUOTES);
  private readonly zones: ZoneRiskCache[] = structuredClone(MOCK_ZONE_SCORES);

  listByProperty(proprieteId: number): Observable<Quote[]> {
    return this.respond.ok(this.quotes.filter((q) => q.proprieteId === proprieteId));
  }

  get(id: number): Observable<Quote> {
    const quote = this.quotes.find((q) => q.id === id);
    return quote ? this.respond.ok(quote) : this.respond.fail(`Devis ${id} introuvable`, 404);
  }

  create(draft: QuoteDraft): Observable<Quote> {
    const zone = this.zones.find((z) => z.zoneId === draft.zoneId);
    if (!zone) return this.respond.fail(`Aucun score pour la zone ${draft.zoneId}`, 404);
    const quote: Quote = {
      ...this.fromDraft(draft, zone),
      id: Math.max(0, ...this.quotes.map((q) => q.id)) + 1,
      status: 'VALID',
      validUntil: isoDaysFromNow(30),
    };
    this.quotes = [...this.quotes, quote];
    return this.respond.ok(quote);
  }

  update(id: number, draft: QuoteDraft): Observable<Quote> {
    const existing = this.quotes.find((q) => q.id === id);
    if (!existing) return this.respond.fail(`Devis ${id} introuvable`, 404);
    if (existing.status !== 'VALID') {
      return this.respond.fail(`Le devis ${id} n'est plus modifiable (${existing.status})`, 409);
    }
    const zone = this.zones.find((z) => z.zoneId === draft.zoneId);
    if (!zone) return this.respond.fail(`Aucun score pour la zone ${draft.zoneId}`, 404);
    const updated: Quote = { ...existing, ...this.fromDraft(draft, zone) };
    this.quotes = this.quotes.map((q) => (q.id === id ? updated : q));
    return this.respond.ok(updated);
  }

  remove(id: number): Observable<void> {
    const existing = this.quotes.find((q) => q.id === id);
    if (!existing) return this.respond.fail(`Devis ${id} introuvable`, 404);
    if (existing.status === 'ACCEPTED') {
      return this.respond.fail(
        'Un devis accepté est lié à une police : suppression interdite',
        409,
      );
    }
    this.quotes = this.quotes.filter((q) => q.id !== id);
    return this.respond.ok(undefined);
  }

  listZoneScores(): Observable<ZoneRiskCache[]> {
    return this.respond.ok(this.zones);
  }

  private fromDraft(
    draft: QuoteDraft,
    zone: ZoneRiskCache,
  ): Omit<Quote, 'id' | 'status' | 'validUntil'> {
    return {
      proprieteId: draft.proprieteId,
      zone: { zoneId: zone.zoneId, score: zone.score },
      zoneScore: zone.score,
      insuredValue: draft.insuredValue,
      deductible: draft.deductible,
      purePremium: draft.purePremium,
      annualPremium: draft.annualPremium,
    };
  }
}
