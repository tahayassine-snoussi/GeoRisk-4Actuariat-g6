export interface AppEnvironment {
  production: boolean;
  appName: string;
  /** Base URL of the API Gateway. Empty string = same origin (dev proxy). */
  apiBaseUrl: string;
  /**
   * true  -> every *Api abstraction is bound to its in-memory mock (no HTTP call).
   * false -> bind the HTTP / OpenAPI-generated implementations (see core/api/api.providers.ts).
   */
  useMockBackend: boolean;
  /**
   * true  -> login/register use the in-memory mock (demo account, nothing leaves the browser).
   * false -> login/register use Keycloak + property-service (see core/auth/keycloak-auth.api.ts).
   * Independent from useMockBackend, so the real login can work while other services are still mocked.
   */
  useMockAuth: boolean;
  /** Keycloak settings (only used when useMockAuth is false). */
  auth: {
    /** Base URL of Keycloak, without trailing slash. */
    keycloakUrl: string;
    realm: string;
    /** Public client of the Angular app (Direct access grants enabled). */
    clientId: string;
  };
  /** Artificial delay applied by mocks, to see loading states. */
  mockLatencyMs: number;
}
