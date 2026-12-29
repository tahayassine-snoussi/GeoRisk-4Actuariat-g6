import { AppEnvironment } from './environment.model';

/**
 * Production environment (Docker image).
 * apiBaseUrl is empty on purpose: Nginx serves the site and forwards /api/** to the gateway (see nginx.conf).
 */
export const environment: AppEnvironment = {
  production: true,
  appName: 'GeoRisk Habitat',
  apiBaseUrl: '',
  useMockBackend: true,
  useMockAuth: false,
  auth: {
    keycloakUrl: 'http://localhost:8080',
    realm: 'georisk',
    clientId: 'georisk-web',
  },
  mockLatencyMs: 0,
};
