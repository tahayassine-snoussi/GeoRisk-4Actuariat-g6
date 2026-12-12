import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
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

@Injectable()
export class MockPricingApi extends PricingApi {
  private readonly respond = mockResponder();

  listByProperty(proprieteId: number): Observable<Quote[]> {
    return this.respond.ok(MOCK_QUOTES.filter((q) => q.proprieteId === proprieteId));
  }
}
