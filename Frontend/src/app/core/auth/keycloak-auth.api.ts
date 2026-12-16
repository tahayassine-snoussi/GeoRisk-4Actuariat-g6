import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, of, switchMap, throwError } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { APP_CONFIG } from '../config/app-config';
import { Proprietaire } from '../models';
import { AuthApi } from './auth.api';
import { AuthSession, LoginRequest, RegisterRequest, TokenSet, UserRole } from './auth.models';

/** Subset of the token endpoint answer (RFC 6749) that we use. */
interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  refresh_expires_in?: number;
}

interface AccessTokenClaims {
  realm_access?: { roles?: string[] };
}

const FORM_HEADERS = { 'Content-Type': 'application/x-www-form-urlencoded' };

/**
 * Real identity provider = Keycloak (passwords are stored and hashed by Keycloak, never by us).
 *
 *  - login    : Angular -> Keycloak token endpoint (direct access grant), then GET /api/proprietaires/me
 *               to obtain the Proprietaire (idProprietaire) linked to the Keycloak user.
 *  - register : Angular -> POST /api/proprietaires/register (property-service creates the Keycloak user
 *               through the Admin API and saves the Proprietaire), then a normal login.
 *  - refresh / logout: Keycloak token and logout endpoints.
 *
 * TODO(security): the direct access grant (password sent by the app) is the simplest option but is
 * discouraged by OAuth 2.1. To move to Authorization Code + PKCE (redirect to Keycloak), only this
 * class and the auth pages change.
 */
@Injectable()
export class KeycloakAuthApi extends AuthApi {
  private readonly http = inject(HttpClient);
  private readonly cfg = inject(APP_CONFIG).auth;

  private readonly oidcUrl = `${this.cfg.keycloakUrl}/realms/${this.cfg.realm}/protocol/openid-connect`;

  login({ email, password }: LoginRequest): Observable<AuthSession> {
    return this.requestTokens({
      grant_type: 'password',
      username: email.trim(),
      password,
    }).pipe(
      switchMap((tokens) => this.withUser(tokens)),
      catchError((e) =>
        this.fail(e, 'Connexion impossible pour le moment.', {
          401: 'Adresse e-mail ou mot de passe incorrect.',
        }),
      ),
    );
  }

  register(request: RegisterRequest): Observable<AuthSession> {
    const body = {
      prenom: request.prenom.trim(),
      nom: request.nom.trim(),
      email: request.email.trim(),
      telephone: request.telephone.trim(),
      password: request.password,
    };
    return this.http.post<unknown>(`${API_ROUTES.property.proprietaires}/register`, body).pipe(
      switchMap(() => this.login({ email: body.email, password: body.password })),
      catchError((e) =>
        this.fail(e, 'Inscription impossible pour le moment.', {
          409: 'Un compte existe déjà avec cette adresse e-mail.',
        }),
      ),
    );
  }

  refresh(refreshToken: string): Observable<TokenSet> {
    return this.requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken });
  }

  override logout(refreshToken: string | undefined): Observable<void> {
    if (!refreshToken) return of(undefined);
    const body = new URLSearchParams({
      client_id: this.cfg.clientId,
      refresh_token: refreshToken,
    }).toString();
    return this.http.post(`${this.oidcUrl}/logout`, body, { headers: FORM_HEADERS }).pipe(
      map(() => undefined),
      catchError(() => of(undefined)), // the local session is already cleared; never block the user
    );
  }

  private requestTokens(params: Record<string, string>): Observable<TokenSet> {
    // URLSearchParams (not HttpParams): it encodes '+' in passwords correctly.
    const body = new URLSearchParams({ client_id: this.cfg.clientId, ...params }).toString();
    return this.http
      .post<TokenResponse>(`${this.oidcUrl}/token`, body, { headers: FORM_HEADERS })
      .pipe(map(toTokenSet));
  }

  /** Reads the Proprietaire of the logged-in Keycloak user (created on first call if needed). */
  private withUser(tokens: TokenSet): Observable<AuthSession> {
    return this.http
      .get<Proprietaire>(`${API_ROUTES.property.proprietaires}/me`, {
        // The session is not stored yet, so the interceptor cannot add the token: do it here.
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
      })
      .pipe(
        map((p) => ({
          ...tokens,
          user: {
            id: p.idProprietaire,
            email: p.email,
            prenom: p.prenom ?? '',
            nom: p.nom ?? '',
            telephone: p.telephone ?? '',
            photo: p.photo ?? null,
            roles: rolesOf(tokens.accessToken),
          },
        })),
      );
  }

  private fail(
    error: unknown,
    fallback: string,
    byStatus: Partial<Record<number, string>> = {},
  ): Observable<never> {
    let message = fallback;
    if (error instanceof HttpErrorResponse) {
      const body = error.error as { message?: unknown } | null;
      if (error.status === 0) {
        message = 'Serveur injoignable. Vérifiez que Keycloak et la gateway sont démarrés.';
      } else if (byStatus[error.status]) {
        message = byStatus[error.status]!;
      } else if (error.status === 400 && typeof body?.message === 'string') {
        message = body.message; // validation message written by the backend
      }
    }
    return throwError(() => new Error(message));
  }
}

function toTokenSet(r: TokenResponse): TokenSet {
  const now = Date.now();
  return {
    accessToken: r.access_token,
    expiresAt: now + r.expires_in * 1000,
    refreshToken: r.refresh_token,
    refreshExpiresAt: r.refresh_expires_in ? now + r.refresh_expires_in * 1000 : undefined,
  };
}

function rolesOf(accessToken: string): UserRole[] {
  const roles = decodePayload(accessToken).realm_access?.roles ?? [];
  return (['CLIENT', 'ADMIN'] as const).filter((r) => roles.includes(r));
}

/** Reads the (unverified) payload of a JWT. Display purposes only: the backend verifies the signature. */
function decodePayload(jwt: string): AccessTokenClaims {
  try {
    const base64 = (jwt.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes)) as AccessTokenClaims;
  } catch {
    return {};
  }
}
