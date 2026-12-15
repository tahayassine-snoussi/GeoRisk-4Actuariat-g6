/**
 * MS5 — risk-engine-service (Python / FastAPI).
 * Mirrors the Pydantic schemas ZoneOut and AlertOut (app/schemas.py, app/models.py).
 * Field names stay in snake_case, exactly as FastAPI serialises them.
 * Gateway route: /zones/** (the /alerts router is not exposed by the gateway yet).
 */

export interface RiskZone {
  /** e.g. "Z01" */
  id: string;
  name: string;
  center_lat: number;
  center_lon: number;
  altitude_m: number;
  river_distance_km: number;
  past_flood_count: number;
  zone_score: number;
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
