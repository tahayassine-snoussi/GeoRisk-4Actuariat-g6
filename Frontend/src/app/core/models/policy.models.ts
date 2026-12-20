/**
 * MS2 — policy-service (Spring Boot).
 * Mirrors entities Policy and PolicyAlertFlag (package tn.esprit.policyservice.domain.entities).
 * Gateway route: /api/policies/**
 */

export type PolicyStatus = 'PROPOSED' | 'ACTIVE' | 'REFUSED' | 'EXPIRED' | 'CANCELLED';

export type Hazard = 'FLOOD';

export type AlertLevel = 'ORANGE' | 'RED';

export interface PolicyAlertFlag {
  id: number;
  alertId: string;
  level: AlertLevel;
  flaggedAt: string;
  validTo: string;
}

export interface Policy {
  id: number;
  policyNumber: string;
  proprieteId: number;
  proprietaireId: number;
  quoteId: number;
  zoneId: string;
  insuredValue: number;
  annualPremium: number;
  coverageLimit: number;
  deductible: number;
  hazard: Hazard;
  /** ISO dates */
  startDate: string;
  endDate: string;
  status: PolicyStatus;
  alertFlags: PolicyAlertFlag[];
}

/** Body of POST /api/policies/proposals (status PROPOSED is set by the backend). */
export interface PolicyProposalDraft {
  proprieteId: number;
  proprietaireId: number;
  quoteId: number;
  zoneId: string;
  insuredValue: number;
  annualPremium: number;
  coverageLimit: number;
  deductible: number;
  hazard: Hazard;
  /** ISO dates (yyyy-MM-dd) */
  startDate: string;
  endDate: string;
}

/** Body of PATCH /api/policies/{id} (ADMIN): at least one field. */
export interface PolicyPatch {
  annualPremium?: number;
  coverageLimit?: number;
  deductible?: number;
  status?: PolicyStatus;
}

/** Optional filters of GET /api/policies (sorted by id, newest first). */
export interface PolicyFilters {
  proprietaireId?: number;
  proprieteId?: number;
  status?: PolicyStatus;
  zoneId?: string;
}

/** Error body of policy-service (ApiError). */
export interface ApiError {
  timestamp: string;
  status: number;
  error: string;
  message: string;
  path: string;
  fieldErrors?: { field: string; message: string }[];
}
