import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_CLAIMS, MOCK_POLICIES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { Claim, ClaimDraft, Expertise, ExpertiseDraft } from '../models';

/**
 * MS4 — claims-service, through the gateway (API_ROUTES.claims).
 * Components depend on this abstract class only; the implementation is chosen in api.providers.ts.
 *
 * Owner ("Mes sinistres"):
 *   GET    /api/claims/mine              -> claims of the logged-in user (read in the token)
 *   GET    /api/claims/{id}              -> one claim (with its expertise)
 *   POST   /api/claims                   -> declaration (checked with policy-service, S6)
 *   PATCH  /api/claims/{id}/confirm      -> pre-claim opened by an alert: PRE_OPENED -> DECLARED
 *   PATCH  /api/claims/{id}/dismiss      -> no damage: PRE_OPENED -> DISMISSED (409 if not PRE_OPENED)
 *
 * Expert / admin ("Gestion des sinistres"):
 *   GET    /api/claims                   -> every claim (ADMIN) / own claims (CLIENT)
 *   PUT    /api/claims/{id}              -> replaces the editable fields (status, amounts, reason…)
 *   DELETE /api/claims/{id}              -> deletes the claim and its expertise (cascade)
 *   POST   /api/claims/pending-check     -> re-checks the PENDING_CHECK claims now
 *   POST   /api/expertises/claim/{id}    -> creates the expertise of a claim (409 if one exists)
 *   PUT    /api/expertises/{id}          -> updates an expertise
 *   DELETE /api/expertises/{id}          -> deletes an expertise
 */
export abstract class ClaimsApi {
  // --- owner ---
  abstract listByOwner(proprietaireId: number): Observable<Claim[]>;
  abstract get(id: number): Observable<Claim>;
  abstract declare(draft: ClaimDraft): Observable<Claim>;
  abstract confirmPreClaim(id: number): Observable<Claim>;
  abstract dismissPreClaim(id: number): Observable<Claim>;

  // --- expert / admin ---
  abstract listAll(): Observable<Claim[]>;
  abstract update(claim: Claim): Observable<Claim>;
  abstract remove(id: number): Observable<void>;
  abstract recheckPending(): Observable<number>;
  abstract createExpertise(claimId: number, draft: ExpertiseDraft): Observable<Expertise>;
  abstract updateExpertise(id: number, draft: ExpertiseDraft): Observable<Expertise>;
  abstract removeExpertise(id: number): Observable<void>;
}

/** Real implementation: HTTP calls to the gateway. */
@Injectable()
export class HttpClaimsApi extends ClaimsApi {
  private readonly http = inject(HttpClient);
  private readonly base = API_ROUTES.claims.claims;
  private readonly expertises = API_ROUTES.claims.expertises;

  /** The backend reads the owner in the Keycloak token: the id is only used by the mock. */
  listByOwner(_proprietaireId: number): Observable<Claim[]> {
    return this.http.get<Claim[]>(`${this.base}/mine`);
  }

  get(id: number): Observable<Claim> {
    return this.http.get<Claim>(`${this.base}/${id}`);
  }

  declare(draft: ClaimDraft): Observable<Claim> {
    return this.http.post<Claim>(this.base, draft);
  }

  confirmPreClaim(id: number): Observable<Claim> {
    return this.http.patch<Claim>(`${this.base}/${id}/confirm`, null);
  }

  dismissPreClaim(id: number): Observable<Claim> {
    return this.http.patch<Claim>(`${this.base}/${id}/dismiss`, null);
  }

  listAll(): Observable<Claim[]> {
    return this.http
      .get<Claim[]>(this.base)
      .pipe(map((list) => [...list].sort((a, b) => b.id - a.id)));
  }

  /** PUT replaces every editable field: the whole claim is sent (claimNumber and expertise are ignored). */
  update(claim: Claim): Observable<Claim> {
    return this.http.put<Claim>(`${this.base}/${claim.id}`, claim);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  recheckPending(): Observable<number> {
    return this.http
      .post<{ updatedClaims: number }>(`${this.base}/pending-check`, null)
      .pipe(map((r) => r.updatedClaims));
  }

  createExpertise(claimId: number, draft: ExpertiseDraft): Observable<Expertise> {
    return this.http.post<Expertise>(`${this.expertises}/claim/${claimId}`, draft);
  }

  updateExpertise(id: number, draft: ExpertiseDraft): Observable<Expertise> {
    return this.http.put<Expertise>(`${this.expertises}/${id}`, draft);
  }

  removeExpertise(id: number): Observable<void> {
    return this.http.delete<void>(`${this.expertises}/${id}`);
  }
}

/** In-memory implementation (demo mode). Applies the same rules as claims-service. */
@Injectable()
export class MockClaimsApi extends ClaimsApi {
  private readonly respond = mockResponder();
  private store: Claim[] = structuredClone(MOCK_CLAIMS);
  private nextId = Math.max(0, ...MOCK_CLAIMS.map((c) => c.id)) + 1;
  private nextExpertiseId = Math.max(0, ...MOCK_CLAIMS.map((c) => c.expertise?.id ?? 0)) + 1;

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

  confirmPreClaim(id: number): Observable<Claim> {
    return this.closePreClaim(id, 'DECLARED');
  }

  dismissPreClaim(id: number): Observable<Claim> {
    return this.closePreClaim(id, 'DISMISSED');
  }

  private closePreClaim(id: number, status: 'DECLARED' | 'DISMISSED'): Observable<Claim> {
    const claim = this.store.find((c) => c.id === id);
    if (!claim) return this.respond.fail(`Claim ${id} introuvable`, 404);
    if (claim.status !== 'PRE_OPENED') {
      return this.respond.fail(`Le sinistre ${id} n'est plus un pré-sinistre`, 409);
    }
    const updated: Claim = { ...claim, status };
    this.store = this.store.map((c) => (c.id === id ? updated : c));
    return this.respond.ok(updated);
  }

  listAll(): Observable<Claim[]> {
    return this.respond.ok([...this.store].sort((a, b) => b.id - a.id));
  }

  update(claim: Claim): Observable<Claim> {
    const existing = this.store.find((c) => c.id === claim.id);
    if (!existing) return this.respond.fail(`Claim ${claim.id} introuvable`, 404);
    // like ClaimServiceImpl.updateClaim: claimNumber and expertise are never changed here
    const updated: Claim = {
      ...claim,
      claimNumber: existing.claimNumber,
      expertise: existing.expertise,
    };
    this.store = this.store.map((c) => (c.id === claim.id ? updated : c));
    return this.respond.ok(updated);
  }

  remove(id: number): Observable<void> {
    if (!this.store.some((c) => c.id === id)) {
      return this.respond.fail(`Claim ${id} introuvable`, 404);
    }
    this.store = this.store.filter((c) => c.id !== id);
    return this.respond.ok(undefined);
  }

  recheckPending(): Observable<number> {
    let updated = 0;
    this.store = this.store.map((c) => {
      if (c.status !== 'PENDING_CHECK') return c;
      const policy = MOCK_POLICIES.find((p) => p.id === c.policyId);
      updated++;
      return policy?.status === 'ACTIVE'
        ? {
          ...c,
          status: 'DECLARED',
          coverageLimit: policy.coverageLimit,
          deductible: policy.deductible,
        }
        : { ...c, status: 'REJECTED', rejectionReason: `La police ${c.policyId} n'est pas active` };
    });
    return this.respond.ok(updated);
  }

  createExpertise(claimId: number, draft: ExpertiseDraft): Observable<Expertise> {
    const claim = this.store.find((c) => c.id === claimId);
    if (!claim) return this.respond.fail(`Claim ${claimId} introuvable`, 404);
    if (claim.expertise) return this.respond.fail('Ce sinistre a déjà une expertise', 409);
    const expertise: Expertise = { ...draft, id: this.nextExpertiseId++ };
    this.store = this.store.map((c) => (c.id === claimId ? { ...c, expertise } : c));
    return this.respond.ok(expertise);
  }

  updateExpertise(id: number, draft: ExpertiseDraft): Observable<Expertise> {
    const claim = this.store.find((c) => c.expertise?.id === id);
    if (!claim) return this.respond.fail(`Expertise ${id} introuvable`, 404);
    const expertise: Expertise = { ...draft, id };
    this.store = this.store.map((c) => (c.id === claim.id ? { ...c, expertise } : c));
    return this.respond.ok(expertise);
  }

  removeExpertise(id: number): Observable<void> {
    const claim = this.store.find((c) => c.expertise?.id === id);
    if (!claim) return this.respond.fail(`Expertise ${id} introuvable`, 404);
    this.store = this.store.map((c) => (c.id === claim.id ? { ...c, expertise: null } : c));
    return this.respond.ok(undefined);
  }
}
