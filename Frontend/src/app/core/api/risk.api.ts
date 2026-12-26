import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_ROUTES } from '../config/api-routes';
import { SILENT_ERRORS } from '../interceptors/http.interceptors';
import { MOCK_RISK_ZONES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { RiskZone } from '../models';
import { rejectDegraded } from './degraded';

/**
 * MS5 — risk-engine-service (FastAPI), through the gateway (API_ROUTES.risk).
 *   GET /api/zones -> every zone with its score and its current flood level
 */
export abstract class RiskApi {
  abstract listZones(): Observable<RiskZone[]>;
}

@Injectable()
export class HttpRiskApi extends RiskApi {
  private readonly http = inject(HttpClient);

  listZones(): Observable<RiskZone[]> {
    // Silent: the page shows its own "unavailable" block, no global toast on top of it.
    const context = new HttpContext().set(SILENT_ERRORS, true);
    return this.http
      .get<RiskZone[]>(API_ROUTES.risk.zones, { context })
      .pipe(rejectDegraded());
  }
}

@Injectable()
export class MockRiskApi extends RiskApi {
  private readonly respond = mockResponder();

  listZones(): Observable<RiskZone[]> {
    return this.respond.ok(MOCK_RISK_ZONES);
  }
}
