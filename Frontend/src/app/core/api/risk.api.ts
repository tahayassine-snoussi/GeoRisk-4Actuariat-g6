import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { SILENT_ERRORS } from '../interceptors/http.interceptors';
import { MOCK_RISK_ZONES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import {
  RiskAlert,
  RiskAlertStats,
  RiskEvaluation,
  RiskLevel,
  RiskZone,
  WeatherSimulationRequest,
  ZoneDraft,
} from '../models';
import { rejectDegraded } from './degraded';

/**
 * MS5 — risk-engine-service (FastAPI), through the gateway (API_ROUTES.risk).
 *   GET  /api/zones               -> every zone with its score and its current flood level
 *   POST /api/weather-simulations -> adds a simulated rain and evaluates the zone (ADMIN)
 *   POST, PUT, DELETE /api/zones  -> creates, edits, deletes a zone (ADMIN)
 *   GET  /api/alerts, /stats      -> issued alerts and their confirmation rate (ADMIN)
 */
export abstract class RiskApi {
  abstract listZones(): Observable<RiskZone[]>;
  abstract simulateRain(request: WeatherSimulationRequest): Observable<RiskEvaluation>;
  abstract createZone(draft: ZoneDraft): Observable<RiskZone>;
  abstract updateZone(id: string, draft: ZoneDraft): Observable<RiskZone>;
  /** Also deletes the readings and the alerts of the zone. */
  abstract removeZone(id: string): Observable<void>;
  /** Most recent first. */
  abstract listAlerts(): Observable<RiskAlert[]>;
  abstract alertStats(): Observable<RiskAlertStats>;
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

  createZone(draft: ZoneDraft): Observable<RiskZone> {
    return this.http
      .post<RiskZone>(API_ROUTES.risk.zones, draft, this.silent())
      .pipe(rejectDegraded());
  }

  updateZone(id: string, draft: ZoneDraft): Observable<RiskZone> {
    return this.http.put<RiskZone>(this.zoneUrl(id), draft, this.silent()).pipe(rejectDegraded());
  }

  removeZone(id: string): Observable<void> {
    return this.http.delete<void>(this.zoneUrl(id), this.silent()).pipe(rejectDegraded());
  }

  listAlerts(): Observable<RiskAlert[]> {
    return this.http.get<RiskAlert[]>(API_ROUTES.risk.alerts, this.silent()).pipe(rejectDegraded());
  }

  alertStats(): Observable<RiskAlertStats> {
    return this.http
      .get<RiskAlertStats>(`${API_ROUTES.risk.alerts}/stats`, this.silent())
      .pipe(rejectDegraded());
  }

  private zoneUrl(id: string): string {
    return `${API_ROUTES.risk.zones}/${encodeURIComponent(id)}`;
  }

  private silent(): { context: HttpContext } {
    return { context: new HttpContext().set(SILENT_ERRORS, true) };
  }
}

@Injectable()
export class MockRiskApi extends RiskApi {
  private readonly respond = mockResponder();
  private zones: RiskZone[] = MOCK_RISK_ZONES;

  listZones(): Observable<RiskZone[]> {
    return this.respond.ok(this.zones);
  }

  createZone(draft: ZoneDraft): Observable<RiskZone> {
    const next = Math.max(0, ...this.zones.map((z) => Number(z.id.slice(1)))) + 1;
    const zone: RiskZone = {
      ...draft,
      id: `Z${String(next).padStart(2, '0')}`,
      zone_score: 0, // computed by MS5 only
      last_level: 'GREEN',
      last_probability: 0,
      claims_paid_total: 0,
    };
    this.zones = [...this.zones, zone];
    return this.respond.ok(zone);
  }

  updateZone(id: string, draft: ZoneDraft): Observable<RiskZone> {
    const zone = this.zones.find((z) => z.id === id);
    if (!zone) return this.respond.fail('Zone inconnue', 404);
    const updated = { ...zone, ...draft };
    this.zones = this.zones.map((z) => (z.id === id ? updated : z));
    return this.respond.ok(updated);
  }

  removeZone(id: string): Observable<void> {
    this.zones = this.zones.filter((z) => z.id !== id);
    return this.respond.ok(undefined);
  }

  listAlerts(): Observable<RiskAlert[]> {
    return this.respond.ok([]);
  }

  alertStats(): Observable<RiskAlertStats> {
    return this.respond.ok({ total: 0, pending: 0, confirmed: 0, false_alarm: 0, precision: null });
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
