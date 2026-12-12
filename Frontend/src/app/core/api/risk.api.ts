import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { MOCK_RISK_ZONES } from '../mock/mock-data';
import { mockResponder } from '../mock/mock-utils';
import { RiskZone } from '../models';

/**
 * MS5 — risk-engine-service (FastAPI), through the gateway (API_ROUTES.risk).
 * Existing backend route: GET /zones
 */
export abstract class RiskApi {
  abstract listZones(): Observable<RiskZone[]>;
}

@Injectable()
export class MockRiskApi extends RiskApi {
  private readonly respond = mockResponder();

  listZones(): Observable<RiskZone[]> {
    return this.respond.ok(MOCK_RISK_ZONES);
  }
}
