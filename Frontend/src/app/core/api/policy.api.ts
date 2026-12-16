import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_POLICIES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { Policy, PolicyFilters, PolicyPatch, PolicyProposalDraft, PolicyStatus } from '../models';

/**
 * MS2 — policy-service, through the gateway (API_ROUTES.policy). Never call port 8082 directly.
 *
 *   GET   /api/policies?proprietaireId=&proprieteId=&status=&zoneId=   CLIENT, ADMIN
 *   GET   /api/policies/{id}                                          CLIENT, ADMIN
 *   POST  /api/policies/proposals                                     CLIENT, ADMIN  (-> PROPOSED)
 *   PATCH /api/policies/{id}                                          ADMIN only
 * There is no DELETE: a policy is never removed, its status changes.
 */
export abstract class PolicyApi {
  abstract list(filters?: PolicyFilters): Observable<Policy[]>;
  abstract get(id: number): Observable<Policy>;
  abstract createProposal(draft: PolicyProposalDraft): Observable<Policy>;
  abstract update(id: number, patch: PolicyPatch): Observable<Policy>;

  /** Used by the dashboard. */
  listByOwner(proprietaireId: number): Observable<Policy[]> {
    return this.list({ proprietaireId });
  }
}

/** Status changes accepted by the backend (others answer 409). */
export const POLICY_TRANSITIONS: Record<PolicyStatus, PolicyStatus[]> = {
  PROPOSED: ['ACTIVE', 'REFUSED', 'CANCELLED'],
  ACTIVE: ['CANCELLED', 'EXPIRED'],
  REFUSED: [],
  EXPIRED: [],
  CANCELLED: [],
};

/** Real implementation: HTTP calls to the gateway (the auth interceptor adds the token). */
@Injectable()
export class HttpPolicyApi extends PolicyApi {
  private readonly http = inject(HttpClient);
  private readonly base = API_ROUTES.policy.policies;

  list(filters: PolicyFilters = {}): Observable<Policy[]> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(filters)) {
      if (value !== undefined && value !== null && value !== '') params = params.set(key, value);
    }
    return this.http.get<Policy[]>(this.base, { params });
  }

  get(id: number): Observable<Policy> {
    return this.http.get<Policy>(`${this.base}/${id}`);
  }

  createProposal(draft: PolicyProposalDraft): Observable<Policy> {
    return this.http.post<Policy>(`${this.base}/proposals`, draft);
  }

  update(id: number, patch: PolicyPatch): Observable<Policy> {
    return this.http.patch<Policy>(`${this.base}/${id}`, patch);
  }
}

/** In-memory implementation (demo mode, useMockAuth = true). Mirrors the backend rules. */
@Injectable()
export class MockPolicyApi extends PolicyApi {
  private readonly respond = mockResponder();
  private store: Policy[] = structuredClone(MOCK_POLICIES);
  private nextId = Math.max(0, ...MOCK_POLICIES.map((p) => p.id)) + 1;

  list(filters: PolicyFilters = {}): Observable<Policy[]> {
    const result = this.store
      .filter(
        (p) =>
          (filters.proprietaireId === undefined || p.proprietaireId === filters.proprietaireId) &&
          (filters.proprieteId === undefined || p.proprieteId === filters.proprieteId) &&
          (filters.status === undefined || p.status === filters.status) &&
          (!filters.zoneId || p.zoneId === filters.zoneId),
      )
      .sort((a, b) => b.id - a.id);
    return this.respond.ok(result);
  }

  get(id: number): Observable<Policy> {
    const found = this.store.find((p) => p.id === id);
    return found ? this.respond.ok(found) : this.respond.fail(`Police introuvable : ${id}`, 404);
  }

  createProposal(draft: PolicyProposalDraft): Observable<Policy> {
    if (draft.endDate <= draft.startDate) {
      return this.respond.fail('endDate doit être postérieure à startDate', 400);
    }
    if (this.store.some((p) => p.quoteId === draft.quoteId)) {
      return this.respond.fail('Une police existe déjà pour ce devis', 409);
    }
    const id = this.nextId++;
    const created: Policy = {
      ...draft,
      id,
      policyNumber: `POL-MOCK${String(id).padStart(4, '0')}`,
      status: 'PROPOSED',
      alertFlags: [],
    };
    this.store = [created, ...this.store];
    return this.respond.ok(created);
  }

  update(id: number, patch: PolicyPatch): Observable<Policy> {
    const existing = this.store.find((p) => p.id === id);
    if (!existing) return this.respond.fail(`Police introuvable : ${id}`, 404);
    if (POLICY_TRANSITIONS[existing.status].length === 0) {
      return this.respond.fail(`Police ${existing.status} : modification impossible`, 409);
    }
    if (
      patch.status &&
      patch.status !== existing.status &&
      !POLICY_TRANSITIONS[existing.status].includes(patch.status)
    ) {
      return this.respond.fail(
        `Transition de statut interdite : ${existing.status} vers ${patch.status}`,
        409,
      );
    }
    const updated: Policy = { ...existing, ...patch };
    this.store = this.store.map((p) => (p.id === id ? updated : p));
    return this.respond.ok(updated);
  }
}
