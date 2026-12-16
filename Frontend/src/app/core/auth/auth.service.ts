import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, shareReplay, tap } from 'rxjs';
import { NotifyService } from '../notifications/notify.service';
import { AuthApi } from './auth.api';
import { AuthSession, AuthUser, LoginRequest, RegisterRequest, UserRole } from './auth.models';
import { SessionStorage } from './session-storage';

/** Refresh the access token when it expires in less than this. */
const EXPIRY_MARGIN_MS = 15_000;

/** Single source of truth for "who is logged in". Components read the signals below. */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(AuthApi);
  private readonly storage = inject(SessionStorage);
  private readonly router = inject(Router);
  private readonly notify = inject(NotifyService);

  private readonly session = signal<AuthSession | null>(this.storage.load());
  /** Shared by concurrent requests so only one refresh call is made. */
  private refreshing: Observable<string | null> | null = null;

  readonly user = computed<AuthUser | null>(() => this.session()?.user ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);
  /** Display only: the backend checks the role on every call. */
  readonly isAdmin = computed(() => this.hasRole('ADMIN'));
  readonly initials = computed(() => {
    const u = this.user();
    return u ? `${u.prenom.charAt(0)}${u.nom.charAt(0)}`.toUpperCase() : '';
  });

  /**
   * Token for the HTTP interceptor. Renews it first when it is about to expire.
   * Emits null (and ends the session) when it cannot be renewed.
   */
  freshToken(): Observable<string | null> {
    const s = this.session();
    if (!s) return of(null);
    if (s.expiresAt - Date.now() > EXPIRY_MARGIN_MS) return of(s.accessToken);
    if (!this.canRefresh(s)) {
      this.expire();
      return of(null);
    }
    this.refreshing ??= this.api.refresh(s.refreshToken!).pipe(
      map((tokens) => {
        this.start({
          ...s,
          ...tokens,
          refreshToken: tokens.refreshToken ?? s.refreshToken,
          refreshExpiresAt: tokens.refreshExpiresAt ?? s.refreshExpiresAt,
        });
        return tokens.accessToken;
      }),
      catchError(() => {
        this.expire();
        return of(null);
      }),
      finalize(() => (this.refreshing = null)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.refreshing;
  }

  hasRole(role: UserRole): boolean {
    return this.session()?.user.roles.includes(role) ?? false;
  }

  /** True while the user can still call the API (valid access token or renewable session). */
  hasValidSession(): boolean {
    const s = this.session();
    if (!s) return false;
    if (s.expiresAt > Date.now() || this.canRefresh(s)) return true;
    this.clear();
    return false;
  }

  login(request: LoginRequest): Observable<AuthUser> {
    return this.api.login(request).pipe(
      tap((s) => this.start(s)),
      map((s) => s.user),
    );
  }

  register(request: RegisterRequest): Observable<AuthUser> {
    return this.api.register(request).pipe(
      tap((s) => this.start(s)),
      map((s) => s.user),
    );
  }

  /** Updates the displayed user (after a profile edit) and keeps the stored session in sync. */
  patchUser(changes: Partial<AuthUser>): void {
    const s = this.session();
    if (!s) return;
    this.start({ ...s, user: { ...s.user, ...changes } });
  }

  /** Drops the local session without calling the identity provider (account already deleted). */
  endSessionLocally(redirectTo = '/'): void {
    this.clear();
    void this.router.navigateByUrl(redirectTo);
  }

  logout(redirectTo = '/'): void {
    const refreshToken = this.session()?.refreshToken;
    this.clear();
    this.api.logout(refreshToken).subscribe(); // revoke the session on the identity provider
    void this.router.navigateByUrl(redirectTo);
  }

  private canRefresh(s: AuthSession): boolean {
    return !!s.refreshToken && (s.refreshExpiresAt ?? 0) > Date.now();
  }

  private expire(): void {
    this.clear();
    this.notify.info('Votre session a expiré, veuillez vous reconnecter.');
    void this.router.navigateByUrl('/connexion');
  }

  private start(session: AuthSession): void {
    this.session.set(session);
    this.storage.save(session);
  }

  private clear(): void {
    this.session.set(null);
    this.storage.clear();
  }
}
