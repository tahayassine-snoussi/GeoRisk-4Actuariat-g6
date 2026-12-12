import { Observable, of } from 'rxjs';
import { AuthSession, LoginRequest, RegisterRequest, TokenSet } from './auth.models';

/**
 * What the app needs from the identity side. The implementation is chosen in
 * core/api/api.providers.ts (MockAuthApi or KeycloakAuthApi) — nothing else changes.
 */
export abstract class AuthApi {
  abstract login(request: LoginRequest): Observable<AuthSession>;
  abstract register(request: RegisterRequest): Observable<AuthSession>;

  /** Exchange a refresh token for new tokens. Default: not supported (mock). */
  abstract refresh(refreshToken: string): Observable<TokenSet>;

  /** Ends the session on the identity provider. Default: nothing to do. */
  logout(_refreshToken: string | undefined): Observable<void> {
    return of(undefined);
  }
}
