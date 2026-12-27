import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { AuthApi } from '../auth/auth.api';
import { KeycloakAuthApi } from '../auth/keycloak-auth.api';
import { MockAuthApi } from '../auth/mock-auth.api';
import { MockNotificationApi, NotificationApi } from '../notifications/notification.api';
import { ClaimsApi, HttpClaimsApi, MockClaimsApi } from './claims.api';
import { HttpPolicyApi, MockPolicyApi, PolicyApi } from './policy.api';
import { HttpPricingApi, MockPricingApi, PricingApi } from './pricing.api';
import { HttpPropertyApi, MockPropertyApi, PropertyApi } from './property.api';
import { HttpRiskApi, MockRiskApi, RiskApi } from './risk.api';

/**
 * Single place where each API abstraction is bound to an implementation.
 *
 * Today: everything is mocked (no backend call at all).
 * Later, for one service at a time:
 *   1. generate its client with `npm run api:<service>` (see README),
 *   2. write `HttpPropertyApi extends PropertyApi` that delegates to the generated client,
 *   3. bind it below instead of the mock — components do not change.
 */
export function provideApis(useMockBackend: boolean, useMockAuth: boolean): EnvironmentProviders {
  if (!useMockBackend) {
    // TODO(backend): bind the HTTP implementations here when they exist.
    console.warn(
      '[GeoRisk] useMockBackend=false but no HTTP implementation exists yet: using mocks.',
    );
  }
  return makeEnvironmentProviders([
    // Auth is switched on its own: real Keycloak login can work while other services are still mocked.
    { provide: AuthApi, useClass: useMockAuth ? MockAuthApi : KeycloakAuthApi },
    // Real login => real property-service (the data belongs to the Keycloak user). Mock login => mock data.
    { provide: PropertyApi, useClass: useMockAuth ? MockPropertyApi : HttpPropertyApi },
    // Same rule for MS3: quotes are linked to the real properties of the Keycloak user.
    { provide: PricingApi, useClass: useMockAuth ? MockPricingApi : HttpPricingApi },
    // MS2: real login => real policy-service (through the gateway), like Property.
    { provide: PolicyApi, useClass: useMockAuth ? MockPolicyApi : HttpPolicyApi },
    // Real login => real claims-service (through the gateway). Mock login => mock data.
    { provide: ClaimsApi, useClass: useMockAuth ? MockClaimsApi : HttpClaimsApi },
    // MS5: real login => real risk-engine (read only, through the gateway).
    { provide: RiskApi, useClass: useMockAuth ? MockRiskApi : HttpRiskApi },
    { provide: NotificationApi, useClass: MockNotificationApi },
  ]);
}
