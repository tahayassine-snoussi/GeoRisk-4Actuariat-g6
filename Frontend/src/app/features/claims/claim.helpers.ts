import { HttpErrorResponse } from '@angular/common/http';
import { ClaimOrigin, ClaimStatus, DamageCause } from '@core/models';

/** Colour family of a badge / card edge. navy, teal and green come from the properties page. */
export type ClaimTone = 'navy' | 'teal' | 'green' | 'orange' | 'warning' | 'danger' | 'muted';

/** Labels of ClaimStatus (backend enum georisk.claimsservice.domain.enums.ClaimStatus). */
export const STATUS_META: Record<ClaimStatus, { label: string; tone: ClaimTone; icon: string }> = {
  PRE_OPENED: { label: 'Pré-ouvert', tone: 'orange', icon: 'notifications_active' },
  PENDING_CHECK: { label: 'Vérification en attente', tone: 'warning', icon: 'hourglass_top' },
  DECLARED: { label: 'Déclaré', tone: 'navy', icon: 'assignment' },
  DISMISSED: { label: 'Classé sans suite', tone: 'muted', icon: 'block' },
  UNDER_EXPERTISE: { label: 'En expertise', tone: 'teal', icon: 'engineering' },
  ACCEPTED: { label: 'Accepté', tone: 'green', icon: 'task_alt' },
  REJECTED: { label: 'Refusé', tone: 'danger', icon: 'cancel' },
  PAID: { label: 'Indemnisé', tone: 'green', icon: 'payments' },
};

export const ORIGIN_META: Record<ClaimOrigin, { label: string; icon: string }> = {
  OWNER_DECLARATION: { label: 'Déclaration', icon: 'edit_note' },
  ALERT_PREOPEN: { label: 'Alerte inondation', icon: 'flood' },
};

export const CAUSE_LABEL: Record<DamageCause, string> = {
  FLOOD: 'Inondation',
  OTHER: 'Autre cause',
};

/** Groups used by the filter chips of the list. */
export type StatusGroup = 'ALL' | 'OPEN' | 'ACCEPTED' | 'CLOSED';

export const STATUS_GROUPS: Record<Exclude<StatusGroup, 'ALL'>, ClaimStatus[]> = {
  OPEN: ['PRE_OPENED', 'PENDING_CHECK', 'DECLARED', 'UNDER_EXPERTISE'],
  ACCEPTED: ['ACCEPTED', 'PAID'],
  CLOSED: ['REJECTED', 'DISMISSED'],
};

/** The 4 steps of the life cycle shown on cards and in the detail dialog. */
export const STEPS = ['Déclaré', 'Expertise', 'Décision', 'Indemnisé'] as const;

/** Index of the current step, and whether the claim stopped there (refused / dismissed). */
export function stepOf(status: ClaimStatus): { index: number; failed: boolean } {
  switch (status) {
    case 'UNDER_EXPERTISE':
      return { index: 1, failed: false };
    case 'ACCEPTED':
      return { index: 2, failed: false };
    case 'REJECTED':
      return { index: 2, failed: true };
    case 'PAID':
      return { index: 3, failed: false };
    case 'DISMISSED':
      return { index: 0, failed: true };
    default: // PRE_OPENED, PENDING_CHECK, DECLARED
      return { index: 0, failed: false };
  }
}

/** Readable message for an error of claims-service (it answers { message } through ApiError). */
export function httpMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { message?: unknown } | null;
    if (typeof body?.message === 'string' && body.message) return body.message;
    if (error.status === 0) return 'Serveur injoignable. Vérifiez que la gateway est démarrée.';
    if (error.status === 503) return 'Le service des sinistres est momentanément indisponible.';
    if (error.status === 404) return 'Ce sinistre est introuvable.';
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message; // mock errors
  return fallback;
}

/** Today in ISO format (yyyy-MM-dd), local time: the max of the incident date field. */
export function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
