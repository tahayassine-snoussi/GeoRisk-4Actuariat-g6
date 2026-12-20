import { HttpErrorResponse } from '@angular/common/http';
import { ApiError, PolicyStatus } from '@core/models';

export type Tone = 'navy' | 'green' | 'orange' | 'red' | 'gray';

export const STATUS_META: Record<PolicyStatus, { label: string; tone: Tone; icon: string }> = {
  PROPOSED: { label: 'Proposée', tone: 'orange', icon: 'hourglass_top' },
  ACTIVE: { label: 'Active', tone: 'green', icon: 'verified_user' },
  REFUSED: { label: 'Refusée', tone: 'red', icon: 'block' },
  EXPIRED: { label: 'Expirée', tone: 'gray', icon: 'event_busy' },
  CANCELLED: { label: 'Annulée', tone: 'gray', icon: 'cancel' },
};

export const STATUS_FILTERS: { value: PolicyStatus | 'ALL'; label: string }[] = [
  { value: 'ALL', label: 'Toutes' },
  { value: 'PROPOSED', label: 'Proposées' },
  { value: 'ACTIVE', label: 'Actives' },
  { value: 'REFUSED', label: 'Refusées' },
  { value: 'EXPIRED', label: 'Expirées' },
  { value: 'CANCELLED', label: 'Annulées' },
];

/** Admin actions on a status change (label of the button). */
export const STATUS_ACTIONS: Partial<Record<PolicyStatus, { label: string; icon: string }>> = {
  ACTIVE: { label: 'Valider', icon: 'check_circle' },
  REFUSED: { label: 'Refuser', icon: 'block' },
  CANCELLED: { label: 'Annuler', icon: 'cancel' },
  EXPIRED: { label: 'Expirer', icon: 'event_busy' },
};

export interface ReadableError {
  message: string;
  fieldErrors: { field: string; message: string }[];
}

/** ApiError of policy-service (message + fieldErrors), network errors and mock errors. */
export function readError(error: unknown, fallback: string): ReadableError {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as Partial<ApiError> | null;
    const fieldErrors = Array.isArray(body?.fieldErrors) ? body.fieldErrors : [];
    if (typeof body?.message === 'string' && body.message) {
      return { message: body.message, fieldErrors };
    }
    if (error.status === 0) {
      return { message: 'Serveur injoignable. Vérifiez que la gateway est démarrée.', fieldErrors };
    }
    if (error.status === 401)
      return { message: 'Session expirée : reconnectez-vous.', fieldErrors };
    if (error.status === 403) return { message: 'Accès refusé : rôle insuffisant.', fieldErrors };
    if (error.status === 404) return { message: 'Police introuvable.', fieldErrors };
    return { message: fallback, fieldErrors };
  }
  if (error instanceof Error && error.message) return { message: error.message, fieldErrors: [] };
  return { message: fallback, fieldErrors: [] };
}

/** yyyy-MM-dd of a local date. */
export function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
