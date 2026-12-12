import { inject } from '@angular/core';
import { Observable, delay, of, throwError, timer, switchMap } from 'rxjs';
import { APP_CONFIG } from '../config/app-config';

/** Small helpers so every mock behaves like a slow network call. */
export function mockResponder() {
  const latency = inject(APP_CONFIG).mockLatencyMs;
  return {
    ok<T>(value: T): Observable<T> {
      return of(structuredClone(value)).pipe(delay(latency));
    },
    fail(message: string, status = 400): Observable<never> {
      return timer(latency).pipe(
        switchMap(() => throwError(() => new MockHttpError(status, message))),
      );
    },
  };
}

export class MockHttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'MockHttpError';
  }
}

/** Date helper for mock data: today +/- n days, ISO format. */
export function isoDaysFromNow(days: number, withTime = false): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return withTime ? d.toISOString() : d.toISOString().slice(0, 10);
}
