/**
 * MS3 — pricing-service (Spring Boot).
 * Mirrors entities ZoneRiskCache and Quote (package tn.esprit.georisk.pricingservice.domain.entities).
 * Gateway routes: /api/quotes/** and /api/zone-scores/**
 */

import { TypeLogement } from './property.models';

export type QuoteStatus = 'VALID' | 'ACCEPTED' | 'EXPIRED';

export interface ZoneRiskCache {
  zoneId: string;
  /** 0 to 100 */
  score: number;
  /** ISO date-time */
  updatedAt: string;
}

export interface Quote {
  id: number;
  /** Property from MS1 (id only, no cross-service FK). */
  proprieteId: number;
  /** @ManyToOne ZoneRiskCache (FK zone_id). */
  zone: Pick<ZoneRiskCache, 'zoneId' | 'score'>;
  /** TND, between 20 000 and 2 000 000 */
  insuredValue: number;
  /** TND */
  deductible: number;
  /** Owner (Keycloak "sub"); null for quotes created before S2. */
  keycloakUserId?: string | null;
  /** Property features used by the premium formula; null for quotes created before S2. */
  type?: TypeLogement | null;
  etage?: number | null;
  anneeConstruction?: number | null;
  /** Score copied at computation time. */
  zoneScore: number;
  purePremium: number;
  annualPremium: number;
  status: QuoteStatus;
  /** ISO date (creation + 30 days). */
  validUntil: string;
}

/**
 * Body of POST /api/quotes and PUT /api/quotes/{id} (record QuoteRequest on the backend).
 * MS3 computes purePremium / annualPremium itself; the owner comes from the token.
 * PUT keeps the quote's frozen zone score and validity date; proprieteId and zoneId cannot change (409).
 */
export interface QuoteDraft {
  proprieteId: number;
  zoneId: string;
  type: TypeLogement;
  /** 0 or null = ground floor */
  etage: number | null;
  /** 1800 to 2100 */
  anneeConstruction: number | null;
  /** TND, between 20 000 and 2 000 000 */
  insuredValue: number;
  /** TND: 500, 1000, 2000 or 5000, at most 5 % of insuredValue; omitted or null = 1000 */
  deductible?: number | null;
}
