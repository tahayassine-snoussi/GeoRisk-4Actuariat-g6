import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MOCK_POLICIES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { Policy } from '../models';

/**
 * MS2 — policy-service, through the gateway (API_ROUTES.policy).
 * TODO(MS2): no "policies of an owner" route exists yet; filtering by owner is done in the mock only.
 */
export abstract class PolicyApi {
  abstract listByOwner(proprietaireId: number): Observable<Policy[]>;
}

@Injectable()
export class MockPolicyApi extends PolicyApi {
  private readonly respond = mockResponder();

  listByOwner(proprietaireId: number): Observable<Policy[]> {
    return this.respond.ok(MOCK_POLICIES.filter((p) => p.proprietaireId === proprietaireId));
  }
}
