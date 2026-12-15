import { InjectionToken } from '@angular/core';
import { environment } from '@env/environment';
import { AppEnvironment } from '@env/environment.model';

/** Inject the environment instead of importing it, so it can be overridden in tests. */
export const APP_CONFIG = new InjectionToken<AppEnvironment>('APP_CONFIG', {
  providedIn: 'root',
  factory: () => environment,
});
