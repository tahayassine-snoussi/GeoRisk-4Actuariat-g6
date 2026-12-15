import { AppEnvironment } from './environment.model';

/**
 * Production environment.
 * TODO(gateway): replace apiBaseUrl with the public URL of the Spring Cloud Gateway once it is deployed.
 */
export const environment: AppEnvironment = {
  production: true,
  appName: 'GeoRisk Habitat',
  apiBaseUrl: 'http://localhost:8086',
  useMockBackend: true,
  useMockAuth: false,
  auth: {
    keycloakUrl: 'http://localhost:8080',
    realm: 'georisk',
    clientId: 'georisk-web',
  },
  mockLatencyMs: 0,
};
