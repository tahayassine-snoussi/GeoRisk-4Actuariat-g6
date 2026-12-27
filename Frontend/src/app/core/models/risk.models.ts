/**
 * MS5 — risk-engine-service (Python / FastAPI).
 * Mirrors the Pydantic schemas ZoneOut and AlertOut (app/schemas.py, app/models.py).
 * Field names stay in snake_case, exactly as FastAPI serialises them.
 * Gateway route: GET /api/zones/** (the /alerts router is not exposed by the gateway yet).
 */

/** Current flood level, from the last evaluation of the forecast rain. */
export type RiskLevel = 'GREEN' | 'YELLOW' | 'ORANGE' | 'RED';

export interface RiskZone {
  /** e.g. "Z01" */
  id: string;
  name: string;
  center_lat: number;
  center_lon: number;
  altitude_m: number;
  river_distance_km: number;
  past_flood_count: number;
  /** Structural score, 0..100: used by MS3 for the premium. */
  zone_score: number;
  last_level: RiskLevel;
  /** Flood probability (0..1) of the last evaluation. */
  last_probability: number;
  claims_paid_total: number;
}

export type RiskAlertLevel = 'ORANGE' | 'RED';

export type RiskAlertOutcome = 'PENDING' | 'CONFIRMED' | 'FALSE_ALARM';

export interface RiskAlert {
  id: string;
  zone_id: string;
  level: RiskAlertLevel;
  probability: number;
  valid_from: string;
  valid_to: string;
  outcome: RiskAlertOutcome;
}
