import {
  AppNotification,
  Claim,
  Policy,
  Propriete,
  Proprietaire,
  Quote,
  RiskZone,
  ZoneRiskCache,
} from '../models';
import { MockPremiumInput, mockPremium } from './mock-premium';
import { isoDaysFromNow } from './mock-utils';

/**
 * One consistent fake dataset shared by every mock API.
 * Values follow the backend entities and the demo data already used in the microservices
 * (DemoDataLoader of MS3, seed zones of MS5). Nothing here is a real person or a real contract.
 */

export const MOCK_PROPRIETAIRE: Proprietaire = {
  idProprietaire: 1,
  keycloakUserId: null,
  nom: 'Démo',
  prenom: 'Sarra',
  email: 'demo@georisk.tn',
  telephone: '+216 20 000 000',
};

export const MOCK_PROPRIETES: Propriete[] = [
  {
    idPropriete: 1,
    adresse: '12 rue des Jasmins',
    ville: 'Ariana',
    latitude: 36.8665,
    longitude: 10.1647,
    zoneId: 'Z02',
    type: 'APPARTEMENT',
    surfaceM2: 110,
    anneeConstruction: 2012,
    etage: 3,
    valeur: 250000,
    quoteId: 1,
    statut: 'TARIFEE',
    proprietaire: { idProprietaire: 1 },
  },
  {
    idPropriete: 2,
    adresse: '5 avenue du Lac',
    ville: 'Tunis',
    latitude: 36.8381,
    longitude: 10.2367,
    zoneId: 'Z01',
    type: 'VILLA',
    surfaceM2: 260,
    anneeConstruction: 2018,
    etage: null,
    valeur: 900000,
    quoteId: 3,
    statut: 'ASSUREE',
    proprietaire: { idProprietaire: 1 },
  },
  {
    idPropriete: 3,
    adresse: '8 rue Ibn Khaldoun',
    ville: 'El Menzah',
    latitude: 36.8427,
    longitude: 10.1728,
    zoneId: 'Z02',
    type: 'MAISON',
    surfaceM2: 180,
    anneeConstruction: 1998,
    etage: null,
    valeur: 420000,
    quoteId: null,
    statut: 'ENREGISTREE',
    proprietaire: { idProprietaire: 1 },
  },
];

export const MOCK_ZONE_SCORES: ZoneRiskCache[] = [
  { zoneId: 'Z01', score: 64, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z02', score: 52, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z03', score: 68, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z04', score: 58, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z05', score: 53, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z06', score: 49, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z07', score: 46, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z08', score: 50, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z09', score: 52, updatedAt: isoDaysFromNow(-1, true) },
  { zoneId: 'Z10', score: 44, updatedAt: isoDaysFromNow(-1, true) },
];

/** Mock quotes: premiums computed with the MS3 formula (mock-premium.ts), never hard-coded. */
const QUOTE_1_INPUT = {
  insuredValue: 250000,
  zoneScore: 52,
  type: 'APPARTEMENT',
  etage: 3,
  anneeConstruction: 2012,
  deductible: 1000,
} as const satisfies MockPremiumInput;

const QUOTE_3_INPUT = {
  insuredValue: 900000,
  zoneScore: 64,
  type: 'VILLA',
  etage: null,
  anneeConstruction: 2018,
  deductible: 2000,
} as const satisfies MockPremiumInput;

export const MOCK_QUOTES: Quote[] = [
  {
    id: 1,
    proprieteId: 1,
    zone: { zoneId: 'Z02', score: QUOTE_1_INPUT.zoneScore },
    ...QUOTE_1_INPUT,
    ...mockPremium(QUOTE_1_INPUT),
    keycloakUserId: null,
    status: 'VALID',
    validUntil: isoDaysFromNow(5),
  },
  {
    id: 3,
    proprieteId: 2,
    zone: { zoneId: 'Z01', score: QUOTE_3_INPUT.zoneScore },
    ...QUOTE_3_INPUT,
    ...mockPremium(QUOTE_3_INPUT),
    keycloakUserId: null,
    status: 'ACCEPTED',
    validUntil: isoDaysFromNow(-60),
  },
];

export const MOCK_POLICIES: Policy[] = [
  {
    id: 1,
    policyNumber: 'POL-2026-0001',
    proprieteId: 2,
    proprietaireId: 1,
    quoteId: 3,
    zoneId: 'Z01',
    insuredValue: 900000,
    annualPremium: mockPremium(QUOTE_3_INPUT).annualPremium,
    coverageLimit: 900000,
    deductible: QUOTE_3_INPUT.deductible,
    hazard: 'FLOOD',
    startDate: isoDaysFromNow(-55),
    endDate: isoDaysFromNow(310),
    status: 'ACTIVE',
    alertFlags: [],
  },
];

export const MOCK_CLAIMS: Claim[] = [
  {
    id: 1,
    claimNumber: 'SIN-2026-0004',
    policyId: 1,
    proprietaireId: 1,
    zoneId: 'Z01',
    origin: 'OWNER_DECLARATION',
    alertId: null,
    incidentDate: isoDaysFromNow(-9),
    estimatedDamage: 14500,
    coverageLimit: 900000,
    deductible: QUOTE_3_INPUT.deductible,
    approvedAmount: null,
    paidAmount: null,
    paidAt: null,
    rejectionReason: null,
    status: 'UNDER_EXPERTISE',
    expertise: null,
  },
];

/** Seed zones of MS5 are Z01..Z09; two of them are enough for the mock. */
export const MOCK_RISK_ZONES: RiskZone[] = [
  {
    id: 'Z01',
    name: 'Ariana Nord',
    center_lat: 36.87,
    center_lon: 10.16,
    altitude_m: 12,
    river_distance_km: 0.8,
    past_flood_count: 4,
    zone_score: 80,
    last_probability: 0.42,
    claims_paid_total: 0,
  },
  {
    id: 'Z02',
    name: 'Les Berges du Lac',
    center_lat: 36.84,
    center_lon: 10.24,
    altitude_m: 4,
    river_distance_km: 2.5,
    past_flood_count: 1,
    zone_score: 35,
    last_probability: 0.12,
    claims_paid_total: 0,
  },
];

export const MOCK_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'n-1',
    kind: 'FLOOD_ALERT',
    title: 'Vigilance orange inondation',
    message: 'Fortes pluies attendues sur la zone Z02 (Ariana) dans les prochaines 48 h.',
    createdAt: isoDaysFromNow(0, true),
    read: false,
    link: '/espace/risques',
  },
  {
    id: 'n-2',
    kind: 'QUOTE',
    title: 'Votre devis expire bientôt',
    message: 'Le devis n°1 (12 rue des Jasmins) reste valable 5 jours.',
    createdAt: isoDaysFromNow(-1, true),
    read: false,
    link: '/espace/devis',
  },
  {
    id: 'n-3',
    kind: 'CLAIM',
    title: 'Sinistre SIN-2026-0004',
    message: 'Une expertise a été demandée pour votre déclaration.',
    createdAt: isoDaysFromNow(-3, true),
    read: false,
    link: '/espace/sinistres',
  },
  {
    id: 'n-4',
    kind: 'POLICY',
    title: 'Contrat activé',
    message: 'Votre contrat POL-2026-0001 est actif.',
    createdAt: isoDaysFromNow(-55, true),
    read: true,
    link: '/espace/contrats',
  },
];
