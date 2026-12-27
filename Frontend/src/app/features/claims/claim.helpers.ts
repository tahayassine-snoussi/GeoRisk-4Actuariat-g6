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

// ---------------------------------------------------------------------------------------------
// Expert / admin ("Gestion des sinistres")
// ---------------------------------------------------------------------------------------------

/**
 * How an admin moves a claim forward. `direct`: one click (with confirmation).
 * `accept` / `reject` / `pay`: opens a small form (amount or reason) before saving.
 */
export type AdminAction =
  | { kind: 'direct'; target: ClaimStatus; label: string; icon: string }
  | { kind: 'accept' | 'reject' | 'pay'; label: string; icon: string };

/** Allowed next steps for each status (the life cycle of the dossier technique). */
export const ADMIN_ACTIONS: Record<ClaimStatus, AdminAction[]> = {
  PRE_OPENED: [
    { kind: 'direct', target: 'DECLARED', label: 'Confirmer', icon: 'check' },
    { kind: 'direct', target: 'DISMISSED', label: 'Classer sans suite', icon: 'block' },
  ],
  PENDING_CHECK: [], // handled by the backend job (or the "Revérifier" button)
  DECLARED: [
    { kind: 'direct', target: 'UNDER_EXPERTISE', label: "Lancer l'expertise", icon: 'engineering' },
    { kind: 'direct', target: 'DISMISSED', label: 'Classer sans suite', icon: 'block' },
  ],
  UNDER_EXPERTISE: [
    { kind: 'accept', label: 'Accepter', icon: 'task_alt' },
    { kind: 'reject', label: 'Refuser', icon: 'cancel' },
  ],
  ACCEPTED: [{ kind: 'pay', label: 'Payer', icon: 'payments' }],
  REJECTED: [],
  DISMISSED: [],
  PAID: [],
};

/** Filters of the admin table. */
export type AdminFilter = 'ALL' | 'TODO' | 'UNDER_EXPERTISE' | 'ACCEPTED' | 'PAID' | 'CLOSED';

export const ADMIN_FILTERS: {
  value: AdminFilter;
  label: string;
  statuses: ClaimStatus[] | null;
}[] = [
  { value: 'ALL', label: 'Tous', statuses: null },
  { value: 'TODO', label: 'À traiter', statuses: ['PRE_OPENED', 'PENDING_CHECK', 'DECLARED'] },
  { value: 'UNDER_EXPERTISE', label: 'En expertise', statuses: ['UNDER_EXPERTISE'] },
  { value: 'ACCEPTED', label: 'À payer', statuses: ['ACCEPTED'] },
  { value: 'PAID', label: 'Indemnisés', statuses: ['PAID'] },
  { value: 'CLOSED', label: 'Refusés / classés', statuses: ['REJECTED', 'DISMISSED'] },
];

/**
 * Suggested indemnity: damage assessed by the expert (else the owner's estimate) minus the
 * deductible, capped by the coverage limit, never negative. The admin can change it.
 */
export function suggestedIndemnity(claim: {
  estimatedDamage: number | null;
  coverageLimit: number | null;
  deductible: number | null;
  expertise: { assessedDamage: number | null } | null;
}): number {
  const damage = claim.expertise?.assessedDamage ?? claim.estimatedDamage ?? 0;
  const net = Math.max(0, damage - (claim.deductible ?? 0));
  return claim.coverageLimit !== null ? Math.min(net, claim.coverageLimit) : net;
}

/** Local date-time without time zone (yyyy-MM-ddTHH:mm:ss), the format of a Java LocalDateTime. */
export function nowLocalIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
  );
}
