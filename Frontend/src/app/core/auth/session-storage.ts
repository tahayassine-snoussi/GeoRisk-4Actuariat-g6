import { Injectable } from '@angular/core';
import { AuthSession } from './auth.models';

const SESSION_KEY = 'gr.session';

/**
 * Persists the session between page reloads.
 * A session is kept while its access token OR its refresh token is still valid
 * (the access token lives only a few minutes with Keycloak).
 * TODO(auth): tokens in localStorage can be read by any script of the page (XSS). For production,
 * prefer Authorization Code + PKCE with in-memory tokens, or an httpOnly cookie set by the gateway.
 */
@Injectable({ providedIn: 'root' })
export class SessionStorage {
  load(): AuthSession | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      const session = raw ? (JSON.parse(raw) as AuthSession) : null;
      if (!session) return null;
      const now = Date.now();
      const refreshable = !!session.refreshToken && (session.refreshExpiresAt ?? 0) > now;
      return session.expiresAt > now || refreshable ? session : null;
    } catch {
      return null;
    }
  }

  save(session: AuthSession): void {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      /* ignore: session stays in memory only */
    }
  }

  clear(): void {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      /* ignore */
    }
  }
}
