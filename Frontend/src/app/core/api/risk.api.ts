import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { SILENT_ERRORS } from '../interceptors/http.interceptors';
import { MOCK_RISK_ZONES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { RiskEvaluation, RiskLevel, RiskZone, WeatherSimulationRequest } from '../models';
import { rejectDegraded } from './degraded';

/**
 * MS5 — risk-engine-service (FastAPI), through the gateway (API_ROUTES.risk).
 *   GET  /api/zones               -> every zone with its score and its current flood level
 *   POST /api/weather-simulations -> adds a simulated rain and evaluates the zone (ADMIN)
 */
export abstract class RiskApi {
  abstract listZones(): Observable<RiskZone[]>;
  abstract simulateRain(request: WeatherSimulationRequest): Observable<RiskEvaluation>;
}

@Injectable()
export class HttpRiskApi extends RiskApi {
  private readonly http = inject(HttpClient);

  listZones(): Observable<RiskZone[]> {
    // Silent: the page shows its own "unavailable" block, no global toast on top of it.
    const context = new HttpContext().set(SILENT_ERRORS, true);
    return this.http.get<RiskZone[]>(API_ROUTES.risk.zones, { context }).pipe(rejectDegraded());
  }

  simulateRain(request: WeatherSimulationRequest): Observable<RiskEvaluation> {
    const context = new HttpContext().set(SILENT_ERRORS, true);
    return this.http
      .post<RiskEvaluation>(API_ROUTES.risk.weatherSimulations, request, { context })
      .pipe(rejectDegraded());
  }
}

@Injectable()
export class MockRiskApi extends RiskApi {
  private readonly respond = mockResponder();
  private zones: RiskZone[] = MOCK_RISK_ZONES;

  listZones(): Observable<RiskZone[]> {
    return this.respond.ok(this.zones);
  }

  /** Demo only: same formula as MS5 (scoring.py), without the alerts. */
  simulateRain({ zoneId, rainMm }: WeatherSimulationRequest): Observable<RiskEvaluation> {
    const zone = this.zones.find((z) => z.id === zoneId);
    if (!zone) return this.respond.fail('Zone inconnue', 404);
    const probability = Math.min(1, rainMm / 100) * (0.5 + zone.zone_score / 200);
    const level: RiskLevel =
      probability >= 0.75
        ? 'RED'
        : probability >= 0.5
          ? 'ORANGE'
          : probability >= 0.25
            ? 'YELLOW'
            : 'GREEN';
    const previous = zone.last_level;
    this.zones = this.zones.map((z) =>
      z.id === zoneId ? { ...z, last_level: level, last_probability: probability } : z,
    );
    return this.respond.ok({
      zone_id: zoneId,
      zone_score: zone.zone_score,
      rain_mm_horizon: rainMm,
      readings_used: 1,
      probability,
      previous_level: previous,
      level,
      alert_created: false,
      alert: null,
    });
  }
}
