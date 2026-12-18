import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { MOCK_PROPRIETAIRE, MOCK_PROPRIETES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { ProfileDraft, Propriete, ProprieteDraft, Proprietaire } from '../models';

/**
 * MS1 — property-service, through the gateway (API_ROUTES.property).
 * Components depend on this abstract class only; the implementation is chosen in api.providers.ts.
 *
 * The backend scopes everything to the owner found in the token:
 *   GET    /api/proprietes          -> only the properties of the logged-in owner
 *   POST   /api/proprietes          -> the owner is taken from the token
 *   PUT    /api/proprietes/{id}     -> 404 when the property is not his
 *   DELETE /api/proprietes/{id}     -> 404 when not his, 409 when a quote is linked
 */
export abstract class PropertyApi {
  abstract list(): Observable<Propriete[]>;
  abstract get(id: number): Observable<Propriete>;
  abstract create(draft: ProprieteDraft): Observable<Propriete>;
  abstract update(id: number, draft: ProprieteDraft): Observable<Propriete>;
  abstract remove(id: number): Observable<void>;
  /** S2 relancé : POST /api/proprietes/{id}/devis -> TARIFEE si MS3 répond. */
  abstract requestQuote(id: number): Observable<Propriete>;
  /** Used by the dashboard. The backend answers 403 for an id other than the caller's. */
  abstract listByOwner(idProprietaire: number): Observable<Propriete[]>;
  abstract getOwner(idProprietaire: number): Observable<Proprietaire>;

  // ---- Profile of the logged-in owner (GET / PUT / DELETE /api/proprietaires/me) ----
  abstract me(): Observable<Proprietaire>;
  abstract updateMe(draft: ProfileDraft): Observable<Proprietaire>;
  /** Deletes the account, its properties and the Keycloak user. 409 when a property has a quote. */
  abstract deleteMe(): Observable<void>;
}

/** Real implementation: HTTP calls to the gateway (the auth interceptor adds the token). */
@Injectable()
export class HttpPropertyApi extends PropertyApi {
  private readonly http = inject(HttpClient);
  private readonly base = API_ROUTES.property.proprietes;

  list(): Observable<Propriete[]> {
    return this.http.get<Propriete[]>(this.base);
  }

  get(id: number): Observable<Propriete> {
    return this.http.get<Propriete>(`${this.base}/${id}`);
  }

  create(draft: ProprieteDraft): Observable<Propriete> {
    return this.http.post<Propriete>(this.base, draft);
  }

  update(id: number, draft: ProprieteDraft): Observable<Propriete> {
    return this.http.put<Propriete>(`${this.base}/${id}`, draft);
  }

  remove(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
  requestQuote(id: number): Observable<Propriete> {
    return this.http.post<Propriete>(`${this.base}/${id}/devis`, {});
  }

  listByOwner(idProprietaire: number): Observable<Propriete[]> {
    return this.http.get<Propriete[]>(`${this.base}/proprietaire/${idProprietaire}`);
  }

  getOwner(idProprietaire: number): Observable<Proprietaire> {
    return this.http.get<Proprietaire>(`${API_ROUTES.property.proprietaires}/${idProprietaire}`);
  }

  me(): Observable<Proprietaire> {
    return this.http.get<Proprietaire>(`${API_ROUTES.property.proprietaires}/me`);
  }

  updateMe(draft: ProfileDraft): Observable<Proprietaire> {
    return this.http.put<Proprietaire>(`${API_ROUTES.property.proprietaires}/me`, draft);
  }

  deleteMe(): Observable<void> {
    return this.http.delete<void>(`${API_ROUTES.property.proprietaires}/me`);
  }
}

/** In-memory implementation (demo mode, useMockAuth = true). Keeps its state while the app runs. */
@Injectable()
export class MockPropertyApi extends PropertyApi {
  private readonly respond = mockResponder();
  private store: Propriete[] = structuredClone(MOCK_PROPRIETES);
  private nextId = Math.max(0, ...MOCK_PROPRIETES.map((p) => p.idPropriete)) + 1;
  private owner: Proprietaire = { ...MOCK_PROPRIETAIRE, photo: null };

  list(): Observable<Propriete[]> {
    return this.respond.ok(this.store);
  }

  get(id: number): Observable<Propriete> {
    const found = this.store.find((p) => p.idPropriete === id);
    return found ? this.respond.ok(found) : this.respond.fail('Propriété introuvable', 404);
  }

  create(draft: ProprieteDraft): Observable<Propriete> {
    const created: Propriete = {
      ...draft,
      idPropriete: this.nextId++,
      quoteId: null,
      statut: 'ENREGISTREE',
      proprietaire: { idProprietaire: MOCK_PROPRIETAIRE.idProprietaire },
    };
    this.store = [...this.store, created];
    return this.respond.ok(created);
  }

  update(id: number, draft: ProprieteDraft): Observable<Propriete> {
    const existing = this.store.find((p) => p.idPropriete === id);
    if (!existing) return this.respond.fail('Propriété introuvable', 404);
    const updated: Propriete = { ...existing, ...draft };
    this.store = this.store.map((p) => (p.idPropriete === id ? updated : p));
    return this.respond.ok(updated);
  }

  remove(id: number): Observable<void> {
    const existing = this.store.find((p) => p.idPropriete === id);
    if (!existing) return this.respond.fail('Propriété introuvable', 404);
    // Même règle que MS1 : seul un logement assuré (devis ACCEPTED, lié à une police) est protégé.
    if (existing.statut === 'ASSUREE') {
      return this.respond.fail(
        `La propriété ${id} est assurée (devis ${existing.quoteId}) : suppression interdite`,
        409,
      );
    }
    this.store = this.store.filter((p) => p.idPropriete !== id);
    return this.respond.ok(undefined);
  }
  requestQuote(id: number): Observable<Propriete> {
    const existing = this.store.find((p) => p.idPropriete === id);
    if (!existing) return this.respond.fail('Propriété introuvable', 404);
    if (existing.statut !== 'ENREGISTREE') {
      return this.respond.fail(`La propriété ${id} a déjà un devis`, 409);
    }
    const updated: Propriete = { ...existing, statut: 'TARIFEE', quoteId: 900 + id };
    this.store = this.store.map((p) => (p.idPropriete === id ? updated : p));
    return this.respond.ok(updated);
  }


  listByOwner(idProprietaire: number): Observable<Propriete[]> {
    return this.respond.ok(
      this.store.filter((p) => p.proprietaire?.idProprietaire === idProprietaire),
    );
  }

  getOwner(idProprietaire: number): Observable<Proprietaire> {
    return idProprietaire === MOCK_PROPRIETAIRE.idProprietaire
      ? this.respond.ok(MOCK_PROPRIETAIRE)
      : this.respond.fail('Propriétaire introuvable', 404);
  }

  me(): Observable<Proprietaire> {
    return this.respond.ok(this.owner);
  }

  updateMe(draft: ProfileDraft): Observable<Proprietaire> {
    this.owner = { ...this.owner, ...draft };
    return this.respond.ok(this.owner);
  }

  deleteMe(): Observable<void> {
    this.store = [];
    return this.respond.ok(undefined);
  }
}
