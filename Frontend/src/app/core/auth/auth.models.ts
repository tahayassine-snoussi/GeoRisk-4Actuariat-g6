/**
 * Front-end auth contract.
 * The user maps to Proprietaire (MS1): `id` = idProprietaire (read from GET /api/proprietaires/me),
 * and Proprietaire.keycloakUserId holds the Keycloak user id (the `sub` claim of the token).
 */
/** Realm roles of Keycloak (realm_access.roles). ADMIN manages policies (MS2). */
export type UserRole = 'CLIENT' | 'ADMIN';

export interface AuthUser {
  id: number;
  email: string;
  prenom: string;
  nom: string;
  telephone: string;
  /** Profile picture (data URL) or null. */
  photo?: string | null;
  roles: UserRole[];
}

/** Tokens issued by the identity provider. Times are epoch milliseconds. */
export interface TokenSet {
  accessToken: string;
  expiresAt: number;
  /** Absent with the mock identity provider. */
  refreshToken?: string;
  refreshExpiresAt?: number;
}

export interface AuthSession extends TokenSet {
  user: AuthUser;
}

export interface LoginRequest {
  email: string;
  password: string;
}

/** Fields of Proprietaire (MS1) + the password needed by the identity provider. */
export interface RegisterRequest {
  prenom: string;
  nom: string;
  email: string;
  telephone: string;
  password: string;
}
