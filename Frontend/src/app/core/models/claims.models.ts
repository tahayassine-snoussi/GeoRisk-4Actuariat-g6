/**
 * MS4 — claims-service (Spring Boot).
 * Mirrors entities Claim and Expertise (package georisk.claimsservice.domain.entities).
 * Gateway routes: /api/claims/** and /api/expertises/**
 */

export type ClaimStatus =
  | 'PRE_OPENED'
  | 'PENDING_CHECK'
  | 'DECLARED'
  | 'DISMISSED'
  | 'UNDER_EXPERTISE'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'PAID';

export type ClaimOrigin = 'ALERT_PREOPEN' | 'OWNER_DECLARATION';

export type DamageCause = 'FLOOD' | 'OTHER';

export interface Expertise {
  id: number;
  expertId: string | null;
  visitDate: string | null;
  cause: DamageCause;
  assessedDamage: number | null;
  findings: string | null;
}

export interface Claim {
  id: number;
  claimNumber: string;
  policyId: number;
  proprietaireId: number;
  zoneId: string | null;
  origin: ClaimOrigin;
  alertId: string | null;
  incidentDate: string;
  /** null for a claim opened by an alert: nobody has assessed the damage yet. */
  estimatedDamage: number | null;
  /** Copied from the policy. null while the claim is PENDING_CHECK. */
  coverageLimit: number | null;
  deductible: number | null;
  approvedAmount: number | null;
  paidAmount: number | null;
  paidAt: string | null;
  rejectionReason: string | null;
  status: ClaimStatus;
  expertise: Expertise | null;
}

/**
 * Body of POST /api/claims (owner declaration).
 * The backend checks the policy with policy-service (S6), then sets claimNumber, origin, status,
 * coverageLimit and deductible itself.
 */
export interface ClaimDraft {
  policyId: number;
  proprietaireId: number;
  zoneId: string | null;
  /** ISO date (yyyy-MM-dd), not in the future. */
  incidentDate: string;
  estimatedDamage: number;
}

/** Body of POST /api/expertises/claim/{claimId} and PUT /api/expertises/{id} (expert / admin). */
export interface ExpertiseDraft {
  expertId: string | null;
  /** ISO date (yyyy-MM-dd). */
  visitDate: string | null;
  cause: DamageCause;
  assessedDamage: number | null;
  findings: string | null;
}
