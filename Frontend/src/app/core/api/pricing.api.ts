import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_QUOTES, MOCK_ZONE_SCORES } from '../mock/mock-data';
import { STANDARD_DEDUCTIBLE, mockDeductibleError, mockPremium } from '../mock/mock-premium';
import { isoDaysFromNow, mockResponder } from '../mock/mock-utils';
import { Quote, QuoteDraft, ZoneRiskCache } from '../models';
import { rejectDegraded } from './degraded';

/**
 * MS3 — pricing-service, through the gateway (API_ROUTES.pricing).
 * Existing backend routes (QuoteRestController, ZoneRiskCacheRestController):
 *   GET    /api/quotes?proprieteId={id}  -> quotes of one property
 *   GET    /api/quotes/{id}              -> 404 when unknown
 *   POST   /api/quotes                   -> 201, premium computed by MS3, VALID 30 days;
 *                                            400 (type, deductible step, > 5 %), 404 unknown zone, 503
 *   PUT    /api/quotes/{id}              -> 200, recomputed with the frozen zone score, same validity;
 *                                            400, 404, 409 (not VALID, or proprieteId / zoneId changed)
 *   DELETE /api/quotes/{id}              -> 204, 409 when the quote is ACCEPTED
 *   GET    /api/zone-scores              -> cached zone scores
 *
 * Security: a CLIENT only sees, changes and deletes his own quotes (404 otherwise); an ADMIN sees all.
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
    const error = this.draftError(draft);
    if (error) return this.respond.fail(error, 400);
    const zone = this.zones.find((z) => z.zoneId === draft.zoneId);
    if (!zone) return this.respond.fail(`Aucun score pour la zone ${draft.zoneId}`, 404);
    const quote: Quote = {
      ...this.fromDraft(draft, zone.score),
      zone: { zoneId: zone.zoneId, score: zone.score },
      keycloakUserId: null,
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
    if (existing.proprieteId !== draft.proprieteId || existing.zone.zoneId !== draft.zoneId) {
      return this.respond.fail('Changer de logement ou de zone : créez un nouveau devis', 409);
    }
    const error = this.draftError(draft);
    if (error) return this.respond.fail(error, 400);
    // Same rule as MS3: frozen zone score, same id and validity date
    const updated: Quote = { ...existing, ...this.fromDraft(draft, existing.zoneScore) };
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

  private draftError(draft: QuoteDraft): string | null {
    return mockDeductibleError(draft.insuredValue, draft.deductible ?? STANDARD_DEDUCTIBLE);
  }

  /** Demo mode: same formula as MS3 (mock-premium.ts). */
  private fromDraft(
    draft: QuoteDraft,
    zoneScore: number,
  ): Omit<Quote, 'id' | 'status' | 'validUntil' | 'zone' | 'keycloakUserId'> {
    const deductible = draft.deductible ?? STANDARD_DEDUCTIBLE;
    const input = { ...draft, zoneScore, deductible };
    return {
      proprieteId: draft.proprieteId,
      zoneScore,
      insuredValue: draft.insuredValue,
      deductible,
      type: draft.type,
      etage: draft.etage,
      anneeConstruction: draft.anneeConstruction,
      ...mockPremium(input),
    };
  }
}
