import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { PricingApi } from '@core/api/pricing.api';
import { AuthService } from '@core/auth/auth.service';
import { API_ROUTES } from '@core/config/api-routes';
import { APP_CONFIG } from '@core/config/app-config';
import { Quote } from '@core/models';
import { Observable, map } from 'rxjs';

/**
 * Helpers local to the policy feature, so the shared auth / pricing files of the team stay untouched.
 */

/** True when the (unverified) access token carries the realm role ADMIN. Display only: the backend checks it. */
export function tokenHasAdmin(token: string | null): boolean {
  if (!token) return false;
  try {
    const base64 = (token.split('.')[1] ?? '').replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes)) as {
      realm_access?: { roles?: string[] };
    };
    return claims.realm_access?.roles?.includes('ADMIN') ?? false;
  } catch {
    return false;
  }
}

/** Signal: is the logged-in user an ADMIN? (call in an injection context) */
export function injectIsAdmin(): Signal<boolean> {
  return toSignal(inject(AuthService).freshToken().pipe(map(tokenHasAdmin)), {
    initialValue: false,
  });
}

/** Route guard of the policy administration page. */
export const policyAdminGuard: CanActivateFn = () => {
  const router = inject(Router);
  return inject(AuthService)
    .freshToken()
    .pipe(
      map((token) => (tokenHasAdmin(token) ? true : router.createUrlTree(['/espace/contrats']))),
    );
};

/**
 * Quotes of a property, to pre-fill the subscription form.
 * Real mode: GET /api/quotes?proprieteId= through the gateway. Demo mode: the team's mock PricingApi.
 */
@Injectable({ providedIn: 'root' })
export class PolicyQuoteLookup {
  private readonly http = inject(HttpClient);
  private readonly pricing = inject(PricingApi);
  private readonly mock = inject(APP_CONFIG).useMockAuth;

  listByProperty(proprieteId: number): Observable<Quote[]> {
    if (this.mock) return this.pricing.listByProperty(proprieteId);
    const params = new HttpParams().set('proprieteId', proprieteId);
    return this.http.get<Quote[]>(API_ROUTES.pricing.quotes, { params });
  }
}
