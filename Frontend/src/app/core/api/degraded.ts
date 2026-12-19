import { OperatorFunction, map } from 'rxjs';

/**
 * Body sent by the gateway FallbackController when a circuit breaker is open:
 * HTTP 200 with `{ degraded: true, message, service, timestamp }` instead of the real data.
 */
interface DegradedBody {
  degraded: true;
  message?: string;
  service?: string;
}

/** Raised when the gateway answered with its fallback instead of the microservice. */
export class ServiceDegradedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ServiceDegradedError';
  }
}

function isDegraded(body: unknown): body is DegradedBody {
  return (
    typeof body === 'object' && body !== null && (body as { degraded?: unknown }).degraded === true
  );
}

/**
 * Turns a gateway fallback answer into an error, so a component never mistakes it for data.
 * Usage: `this.http.get<Quote[]>(url).pipe(rejectDegraded())`.
 */
export function rejectDegraded<T>(): OperatorFunction<T, T> {
  return map((body) => {
    if (isDegraded(body)) {
      throw new ServiceDegradedError(body.message ?? 'Service temporairement indisponible.');
    }
    return body;
  });
}
