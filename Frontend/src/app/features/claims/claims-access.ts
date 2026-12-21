import { Signal, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '@core/auth/auth.service';
import { APP_CONFIG } from '@core/config/app-config';
import { map } from 'rxjs';
import { tokenHasAdmin } from '../policies/policy-access';

/**
 * Who can open "Gestion des sinistres" (expert / admin).
 * Real mode: the Keycloak realm role ADMIN, read in the token exactly like the policy admin page.
 * Demo mode (useMockAuth): always allowed, so the page can be shown without Keycloak.
 * Display only: claims-service does not check the token yet (see README / next step: security).
 */
function isClaimsAdmin(token: string | null, demo: boolean): boolean {
  return demo ? token !== null : tokenHasAdmin(token);
}

/** Signal: can the logged-in user manage claims? (call in an injection context) */
export function injectIsClaimsAdmin(): Signal<boolean> {
  const demo = inject(APP_CONFIG).useMockAuth;
  return toSignal(
    inject(AuthService)
      .freshToken()
      .pipe(map((token) => isClaimsAdmin(token, demo))),
    { initialValue: false },
  );
}

/** Route guard of the claims administration page. */
export const claimsAdminGuard: CanActivateFn = () => {
  const router = inject(Router);
  const demo = inject(APP_CONFIG).useMockAuth;
  return inject(AuthService)
    .freshToken()
    .pipe(
      map((token) =>
        isClaimsAdmin(token, demo) ? true : router.createUrlTree(['/espace/sinistres']),
      ),
    );
};
