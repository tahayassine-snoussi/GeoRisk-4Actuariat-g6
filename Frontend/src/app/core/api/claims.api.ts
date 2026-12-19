import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_CLAIMS, MOCK_POLICIES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { Claim, ClaimDraft } from '../models';

/**
 * MS4 — claims-service, through the gateway (API_ROUTES.claims).
 * Components depend on this abstract class only; the implementation is chosen in api.providers.ts.
 *
 *   GET  /api/claims/proprietaire/{id} -> claims of an owner, most recent first
 *   GET  /api/claims/{id}              -> one claim (with its expertise)
 *   POST /api/claims                   -> declaration: the backend checks the policy with
 *                                         policy-service (404 unknown, 409 not active / out of
 *                                         period, 400 future date) or stores it in PENDING_CHECK
 *                                         when policy-service is down.
 */
export abstract class ClaimsApi {
  abstract listByOwner(proprietaireId: number): Observable<Claim[]>;
  abstract get(id: number): Observable<Claim>;
  abstract declare(draft: ClaimDraft): Observable<Claim>;
}

/** Real implementation: HTTP calls to the gateway. */
@Injectable()
export class HttpClaimsApi extends ClaimsApi {
  private readonly http = inject(HttpClient);
  private readonly base = API_ROUTES.claims.claims;

  listByOwner(proprietaireId: number): Observable<Claim[]> {
    return this.http.get<Claim[]>(`${this.base}/proprietaire/${proprietaireId}`);
  }

  get(id: number): Observable<Claim> {
    return this.http.get<Claim>(`${this.base}/${id}`);
  }

  declare(draft: ClaimDraft): Observable<Claim> {
    return this.http.post<Claim>(this.base, draft);
  }
}

/** In-memory implementation (demo mode). Applies the same rules as ClaimServiceImpl.addClaim. */
@Injectable()
export class MockClaimsApi extends ClaimsApi {
  private readonly respond = mockResponder();
  private store: Claim[] = structuredClone(MOCK_CLAIMS);
  private nextId = Math.max(0, ...MOCK_CLAIMS.map((c) => c.id)) + 1;

  listByOwner(proprietaireId: number): Observable<Claim[]> {
    return this.respond.ok(
      this.store.filter((c) => c.proprietaireId === proprietaireId).sort((a, b) => b.id - a.id),
    );
  }

  get(id: number): Observable<Claim> {
    const found = this.store.find((c) => c.id === id);
    return found ? this.respond.ok(found) : this.respond.fail(`Claim ${id} introuvable`, 404);
  }

  declare(draft: ClaimDraft): Observable<Claim> {
    const today = new Date().toISOString().slice(0, 10);
    if (draft.incidentDate > today) {
      return this.respond.fail(
        `La date du sinistre (${draft.incidentDate}) ne peut pas être dans le futur`,
        400,
      );
    }
    const policy = MOCK_POLICIES.find((p) => p.id === draft.policyId);
    if (!policy) {
      return this.respond.fail(
        'Ressource introuvable dans policy-service (police inexistante)',
        404,
      );
    }
    if (policy.status !== 'ACTIVE') {
      return this.respond.fail(
        `La police ${policy.id} n'est pas active (statut : ${policy.status})`,
        409,
      );
    }
    if (draft.incidentDate < policy.startDate || draft.incidentDate > policy.endDate) {
      return this.respond.fail(
        `La date du sinistre (${draft.incidentDate}) est hors de la période de couverture (${policy.startDate} -> ${policy.endDate})`,
        409,
      );
    }
    const id = this.nextId++;
    const created: Claim = {
      ...draft,
      id,
      claimNumber: `CLM-${new Date().getFullYear()}-${String(id).padStart(8, '0')}`,
      zoneId: draft.zoneId ?? policy.zoneId,
      origin: 'OWNER_DECLARATION',
      alertId: null,
      coverageLimit: policy.coverageLimit,
      deductible: policy.deductible,
      approvedAmount: null,
      paidAmount: null,
      paidAt: null,
      rejectionReason: null,
      status: 'DECLARED',
      expertise: null,
    };
    this.store = [created, ...this.store];
    return this.respond.ok(created);
  }
}
