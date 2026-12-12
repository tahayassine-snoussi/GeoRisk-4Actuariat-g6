import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { GATEWAY_PREFIXES } from '../config/api-routes';
import { APP_CONFIG } from '../config/app-config';
import { NotifyService } from '../notifications/notify.service';

const isGatewayCall = (url: string) => GATEWAY_PREFIXES.some((p) => url.startsWith(p));

/**
 * 1. Adds `Authorization: Bearer <token>` to every gateway call when a session exists.
 *    The token is renewed first if it is about to expire (Keycloak access tokens are short-lived).
 *    A header already set by the caller (e.g. right after login) is left untouched.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isGatewayCall(req.url) || req.headers.has('Authorization')) return next(req);
  return inject(AuthService)
    .freshToken()
    .pipe(
      switchMap((token) =>
        next(token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req),
      ),
    );
};

/** 2. Prefixes relative gateway paths (/api/..., /zones) with environment.apiBaseUrl. */
export const apiBaseUrlInterceptor: HttpInterceptorFn = (req, next) => {
  const base = inject(APP_CONFIG).apiBaseUrl;
  if (!base || !isGatewayCall(req.url)) return next(req);
  return next(req.clone({ url: `${base}${req.url}` }));
};

/** 3. Central HTTP error handling (session expiry, gateway down, circuit breaker open). */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthService);
  const notify = inject(NotifyService);
  return next(req).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401 && auth.isAuthenticated()) {
          notify.info('Votre session a expiré, veuillez vous reconnecter.');
          auth.logout('/connexion');
        } else if (error.status === 0 && isGatewayCall(req.url)) {
          notify.error('Le serveur est injoignable. Vérifiez la gateway (port 8086).');
        } else if (error.status === 503) {
          notify.error('Service momentanément indisponible. Réessayez dans un instant.');
        }
        // TODO(gateway): the FallbackController answers 200 with { degraded: true };
        // detect it here once the response format is final.
      }
      return throwError(() => error);
    }),
  );
};
