/**
 * MS1 — property-service (Spring Boot).
 * Mirrors entities Proprietaire and Propriete (package georisk.propertyservice.domain.entities).
 * Gateway routes: /api/proprietaires/** and /api/proprietes/**
 */

export type TypeLogement = 'APPARTEMENT' | 'MAISON' | 'VILLA';

export type StatutPropriete = 'ENREGISTREE' | 'TARIFEE' | 'ASSUREE';

export interface Proprietaire {
  idProprietaire: number;
  /** Id of the Keycloak user (`sub` claim of the token). */
  keycloakUserId: string | null;
  nom: string;
  prenom: string;
  email: string;
  telephone: string;
  /** Profile picture as a data URL (JPEG), or null. */
  photo?: string | null;
}

/** Body of PUT /api/proprietaires/me. The e-mail cannot be changed here (it is the Keycloak login). */
export interface ProfileDraft {
  prenom: string;
  nom: string;
  telephone: string;
  photo: string | null;
}

export interface Propriete {
  idPropriete: number;
  adresse: string;
  ville: string;
  latitude: number;
  longitude: number;
  /** Zone identifier coming from MS5 (risk-engine). Empty until the zone is attributed. */
  zoneId: string | null;
  type: TypeLogement;
  surfaceM2: number;
  anneeConstruction: number | null;
  etage: number | null;
  /** Declared value (TND). BigDecimal on the backend -> number here. */
  valeur: number;
  /** Quote accepted for this property (MS3), if any. */
  quoteId: number | null;
  statut: StatutPropriete;
  /** @ManyToOne Proprietaire on the backend (set by the server from the token). */
  proprietaire: Pick<Proprietaire, 'idProprietaire'> | null;
}

/**
 * Body of POST / PUT /api/proprietes.
 * Not sent (managed by the server): idPropriete, proprietaire, quoteId, statut.
 * PUT overwrites every field below, so zoneId / latitude / longitude must be sent back unchanged.
 */
export interface ProprieteDraft {
  adresse: string;
  ville: string;
  latitude: number;
  longitude: number;
  zoneId: string | null;
  type: TypeLogement;
  surfaceM2: number;
  anneeConstruction: number | null;
  etage: number | null;
  valeur: number;
}
