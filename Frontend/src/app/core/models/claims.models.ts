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
  expertId: string;
  visitDate: string;
  cause: DamageCause;
  assessedDamage: number;
  findings: string;
}

export interface Claim {
  id: number;
  claimNumber: string;
  policyId: number;
  proprietaireId: number;
  zoneId: string;
  origin: ClaimOrigin;
  alertId: string | null;
  incidentDate: string;
  estimatedDamage: number;
  coverageLimit: number;
  deductible: number;
  approvedAmount: number | null;
  paidAmount: number | null;
  paidAt: string | null;
  rejectionReason: string | null;
  status: ClaimStatus;
  expertise: Expertise | null;
}
