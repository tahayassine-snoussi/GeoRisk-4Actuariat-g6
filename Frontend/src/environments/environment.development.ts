import { AppEnvironment } from './environment.model';

/**
 * Development environment (`ng serve`).
 * apiBaseUrl is empty on purpose: requests go to the Angular dev server,
 * which forwards /api/** and /zones/** to the gateway (see proxy.conf.json).
 */
export const environment: AppEnvironment = {
  production: false,
  appName: 'GeoRisk Habitat',
  apiBaseUrl: '',
  useMockBackend: true,
  useMockAuth: false,
  auth: {
    keycloakUrl: 'http://localhost:8080',
    realm: 'georisk',
    clientId: 'georisk-web',
  },
  mockLatencyMs: 350,
};
