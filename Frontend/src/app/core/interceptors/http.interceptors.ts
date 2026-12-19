import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpResponse,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, map, switchMap, throwError } from 'rxjs';
import { AuthService } from '../auth/auth.service';
import { GATEWAY_PREFIXES } from '../config/api-routes';
import { APP_CONFIG } from '../config/app-config';
import { NotifyService } from '../notifications/notify.service';

const isGatewayCall = (url: string) => GATEWAY_PREFIXES.some((p) => url.startsWith(p));

/** Body sent by the gateway's FallbackController (HTTP 200) when its circuit breaker or time limit cuts a call. */
interface GatewayFallbackBody {
  degraded: true;
  service: string;
  message?: string;
}

const isFallbackBody = (body: unknown): body is GatewayFallbackBody =>
  typeof body === 'object' &&
  body !== null &&
  (body as { degraded?: unknown }).degraded === true &&
  typeof (body as { service?: unknown }).service === 'string';

/**
 * The same fallback covers a stopped service and a call slower than the gateway's time limit
 * (the service may then still finish), so the message stays neutral.
 */
const degradedMessage = (body: GatewayFallbackBody) =>
  `${body.message ?? 'Service momentanément indisponible'}. ` +
  "Si vous veniez d'enregistrer quelque chose, rechargez la page pour vérifier avant de réessayer.";

/**
 * Set on a request that handles its own failure (e.g. a backup list): the errorInterceptor
 * then shows no global notification for it. The error is still passed on to the caller.
 */
export const SILENT_ERRORS = new HttpContextToken<boolean>(() => false);

/** True for the error the errorInterceptor builds from a gateway fallback answer. */
export function isDegraded(error: unknown): boolean {
  return error instanceof HttpErrorResponse && isFallbackBody(error.error);
}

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
    // The gateway's fallback answers 200, but it is not the requested data: the call was cut
    // (service down, or slower than the gateway's time limit, while the service may still finish).
    // Turn it into a 503 so callers never treat { degraded: true } as a real result.
    map((event) => {
      if (event instanceof HttpResponse && isFallbackBody(event.body)) {
        throw new HttpErrorResponse({
          status: 503,
          statusText: 'Gateway fallback',
          url: event.url ?? req.url,
          headers: event.headers,
          error: { ...event.body, message: degradedMessage(event.body) },
        });
      }
      return event;
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse) {
        // A silent request keeps the session handling (401) but shows no "unavailable" toast.
        const silent = req.context.get(SILENT_ERRORS);
        if (error.status === 401 && auth.isAuthenticated()) {
          notify.info('Votre session a expiré, veuillez vous reconnecter.');
          auth.logout('/connexion');
        } else if (silent) {
          // the caller has its own fallback
        } else if (error.status === 0 && isGatewayCall(req.url)) {
          notify.error('Le serveur est injoignable. Vérifiez la gateway (port 8086).');
        } else if (error.status === 503) {
          notify.error(
            isDegraded(error)
              ? ((error.error as GatewayFallbackBody).message ??
                  'Service momentanément indisponible.')
              : 'Service momentanément indisponible. Réessayez dans un instant.',
          );
        }
      }
      return throwError(() => error);
    }),
  );
};
