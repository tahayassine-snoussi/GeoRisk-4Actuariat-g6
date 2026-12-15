import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MOCK_PROPRIETAIRE } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { AuthApi } from './auth.api';
import { AuthSession, AuthUser, LoginRequest, RegisterRequest, TokenSet } from './auth.models';

/** Demo credentials shown on the login page. */
export const DEMO_CREDENTIALS = { email: 'demo@georisk.tn', password: 'Demo1234!' } as const;

interface StoredUser extends AuthUser {
  /** DEMO ONLY: a real backend never stores or returns a password. */
  password: string;
}

const USERS_KEY = 'gr.mock.users';
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

/**
 * Fake identity provider kept in localStorage.
 * It issues an unsigned JWT-shaped token so the interceptor and guards behave as in production.
 */
@Injectable()
export class MockAuthApi extends AuthApi {
  private readonly respond = mockResponder();

  login({ email, password }: LoginRequest): Observable<AuthSession> {
    const user = this.users().find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user || user.password !== password) {
      return this.respond.fail('Adresse e-mail ou mot de passe incorrect.', 401);
    }
    return this.respond.ok(this.sessionFor(user));
  }

  register(request: RegisterRequest): Observable<AuthSession> {
    const users = this.users();
    if (users.some((u) => u.email.toLowerCase() === request.email.trim().toLowerCase())) {
      return this.respond.fail('Un compte existe déjà avec cette adresse e-mail.', 409);
    }
    const user: StoredUser = {
      id: Math.max(...users.map((u) => u.id)) + 1,
      email: request.email.trim(),
      prenom: request.prenom.trim(),
      nom: request.nom.trim(),
      telephone: request.telephone.trim(),
      roles: ['CLIENT'],
      password: request.password,
    };
    this.save([...users.filter((u) => u.id !== MOCK_PROPRIETAIRE.idProprietaire), user]);
    return this.respond.ok(this.sessionFor(user));
  }

  /** The mock session lasts 8 h and is never refreshed. */
  refresh(): Observable<TokenSet> {
    return this.respond.fail('Session expirée.', 401);
  }

  private users(): StoredUser[] {
    const demo: StoredUser = {
      id: MOCK_PROPRIETAIRE.idProprietaire,
      email: DEMO_CREDENTIALS.email,
      prenom: MOCK_PROPRIETAIRE.prenom,
      nom: MOCK_PROPRIETAIRE.nom,
      telephone: MOCK_PROPRIETAIRE.telephone,
      roles: ['CLIENT'],
      password: DEMO_CREDENTIALS.password,
    };
    try {
      const raw = localStorage.getItem(USERS_KEY);
      return [demo, ...(raw ? (JSON.parse(raw) as StoredUser[]) : [])];
    } catch {
      return [demo];
    }
  }

  private save(users: StoredUser[]): void {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch {
      /* storage unavailable: registration only lasts for this page */
    }
  }

  private sessionFor({ password: _password, ...user }: StoredUser): AuthSession {
    const expiresAt = Date.now() + SESSION_DURATION_MS;
    const header = toBase64Url({ alg: 'none', typ: 'JWT' });
    const payload = toBase64Url({
      sub: String(user.id),
      email: user.email,
      roles: user.roles,
      exp: Math.floor(expiresAt / 1000),
    });
    return { accessToken: `${header}.${payload}.mock-signature`, expiresAt, user };
  }
}

function toBase64Url(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = '';
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
