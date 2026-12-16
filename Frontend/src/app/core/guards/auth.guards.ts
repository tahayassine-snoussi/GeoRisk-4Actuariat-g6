import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { UserRole } from '../auth/auth.models';
import { AuthService } from '../auth/auth.service';

/** Authenticated area: redirects to the login page and remembers where the user wanted to go. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  return auth.hasValidSession()
    ? true
    : inject(Router).createUrlTree(['/connexion'], { queryParams: { returnUrl: state.url } });
};

/** Role-restricted page (e.g. policy administration): other users go back to their space. */
export const roleGuard =
  (role: UserRole): CanActivateFn =>
  () =>
    inject(AuthService).hasRole(role) ? true : inject(Router).createUrlTree(['/espace']);

/** Login / register pages: an already logged-in user goes straight to his space. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  return auth.hasValidSession() ? inject(Router).createUrlTree(['/espace']) : true;
};
