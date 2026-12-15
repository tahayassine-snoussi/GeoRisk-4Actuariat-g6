import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MOCK_CLAIMS } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { Claim } from '../models';

/**
 * MS4 — claims-service, through the gateway (API_ROUTES.claims).
 * TODO(MS4): no "claims of an owner" route exists yet; filtering by owner is done in the mock only.
 */
export abstract class ClaimsApi {
  abstract listByOwner(proprietaireId: number): Observable<Claim[]>;
}

@Injectable()
export class MockClaimsApi extends ClaimsApi {
  private readonly respond = mockResponder();

  listByOwner(proprietaireId: number): Observable<Claim[]> {
    return this.respond.ok(MOCK_CLAIMS.filter((c) => c.proprietaireId === proprietaireId));
  }
}
