/**
 * MS3 — pricing-service (Spring Boot).
 * Mirrors entities ZoneRiskCache and Quote (package tn.esprit.georisk.pricingservice.domain.entities).
 * Gateway routes: /api/quotes/** and /api/zone-scores/**
 */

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
 * Not sent (decided by the server): id, status, validUntil, zoneScore.
 * TODO(backend): purePremium / annualPremium should be computed by MS3, not sent by the client.
 */
export interface QuoteDraft {
  proprieteId: number;
  zoneId: string;
  insuredValue: number;
  deductible: number;
  purePremium: number;
  annualPremium: number;
}
