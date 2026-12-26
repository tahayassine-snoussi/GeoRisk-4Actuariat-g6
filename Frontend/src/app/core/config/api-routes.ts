/**
 * Route prefixes exposed by the Spring Cloud Gateway (Backend/gateway/application.properties).
 * The front end only ever talks to the gateway: never to a microservice port directly.
 */
export const API_ROUTES = {
  property: {
    service: 'PROPERTY-SERVICE',
    proprietes: '/api/proprietes',
    proprietaires: '/api/proprietaires',
  },
  policy: {
    service: 'POLICY-SERVICE',
    policies: '/api/policies',
  },
  pricing: {
    service: 'PRICING-SERVICE',
    quotes: '/api/quotes',
    zoneScores: '/api/zone-scores',
  },
  claims: {
    service: 'CLAIMS-SERVICE',
    claims: '/api/claims',
    expertises: '/api/expertises',
  },
  risk: {
    service: 'RISK-ENGINE-SERVICE',
    /** GET: everyone. POST / PUT / DELETE: ADMIN role, checked by the gateway. */
    zones: '/api/zones',
    /** GET only, ADMIN role checked by the gateway. */
    alerts: '/api/alerts',
    /** POST only, ADMIN role checked by the gateway. */
    weatherSimulations: '/api/weather-simulations',
  },
  // TODO(auth): no authentication endpoint exists yet (JWT at the gateway, maybe Keycloak).
  // Add it here once it is defined — do not guess it.
} as const;

/** Prefixes that must receive the gateway base URL and the Authorization header. */
export const GATEWAY_PREFIXES: readonly string[] = ['/api/', '/zones'];
