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
