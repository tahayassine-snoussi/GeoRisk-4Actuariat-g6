import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_QUOTES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { Quote } from '../models';

/**
 * MS3 — pricing-service, through the gateway (API_ROUTES.pricing).
 * Existing backend route (QuoteRestController): GET /api/quotes?proprieteId={id}
 */
export abstract class PricingApi {
  abstract listByProperty(proprieteId: number): Observable<Quote[]>;
}

/**
 * Real implementation (read-only), added for the policy subscription page (MS2):
 * GET /api/quotes?proprieteId={id} through the gateway.
 */
@Injectable()
export class HttpPricingApi extends PricingApi {
  private readonly http = inject(HttpClient);

  listByProperty(proprieteId: number): Observable<Quote[]> {
    const params = new HttpParams().set('proprieteId', proprieteId);
    return this.http.get<Quote[]>(API_ROUTES.pricing.quotes, { params });
  }
}

@Injectable()
export class MockPricingApi extends PricingApi {
  private readonly respond = mockResponder();

  listByProperty(proprieteId: number): Observable<Quote[]> {
    return this.respond.ok(MOCK_QUOTES.filter((q) => q.proprieteId === proprieteId));
  }
}
