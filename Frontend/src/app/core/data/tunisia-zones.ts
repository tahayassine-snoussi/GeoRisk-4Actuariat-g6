/**
 * Backup list of the zones covered by GeoRisk Habitat (same ids / centres as the `zone` table of
 * risk-engine-service). Used when MS5 cannot be reached; the live list comes from ZonesStore.
 */
export interface CoveredZone {
  id: string;
  name: string;
  lat: number;
  lon: number;
  altitudeM: number;
}

export const COVERED_ZONES: readonly CoveredZone[] = [
  { id: 'Z01', name: 'Tunis Centre', lat: 36.8065, lon: 10.1815, altitudeM: 10 },
  { id: 'Z02', name: 'Ariana', lat: 36.8665, lon: 10.1647, altitudeM: 20 },
  { id: 'Z03', name: 'Ben Arous', lat: 36.7531, lon: 10.2189, altitudeM: 15 },
  { id: 'Z04', name: 'Manouba', lat: 36.8101, lon: 10.0863, altitudeM: 25 },
  { id: 'Z05', name: 'Nabeul', lat: 36.4513, lon: 10.7357, altitudeM: 30 },
  { id: 'Z06', name: 'Sousse', lat: 35.8256, lon: 10.6084, altitudeM: 15 },
  { id: 'Z07', name: 'Sfax', lat: 34.7406, lon: 10.7603, altitudeM: 10 },
  { id: 'Z08', name: 'Bizerte', lat: 37.2744, lon: 9.8739, altitudeM: 8 },
  { id: 'Z09', name: 'Gabès', lat: 33.8815, lon: 10.0982, altitudeM: 5 },
  { id: 'Z10', name: 'Jendouba', lat: 36.5011, lon: 8.7802, altitudeM: 140 },
];

/** A point is "covered" when it lies within this distance of a zone centre. */
export const COVERAGE_RADIUS_KM = 30;

/** Rough bounding box of Tunisia (also enforced by property-service). */
export const TUNISIA_BOUNDS = { south: 30.0, west: 7.0, north: 37.8, east: 12.0 } as const;

export interface ZoneMatch {
  zone: CoveredZone;
  distanceKm: number;
  covered: boolean;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Nearest zone of a point, and whether the point is inside its coverage radius.
 * `zones` defaults to the backup list; pass the list coming from MS5 when available.
 */
export function nearestZone(
  lat: number,
  lon: number,
  zones: readonly CoveredZone[] = COVERED_ZONES,
): ZoneMatch {
  let best: ZoneMatch | null = null;
  for (const zone of zones) {
    const d = distanceKm(lat, lon, zone.lat, zone.lon);
    if (!best || d < best.distanceKm) best = { zone, distanceKm: d, covered: false };
  }
  const match = best!;
  return { ...match, covered: match.distanceKm <= COVERAGE_RADIUS_KM };
}

export function zoneById(
  id: string | null | undefined,
  zones: readonly CoveredZone[] = COVERED_ZONES,
): CoveredZone | undefined {
  return id ? zones.find((z) => z.id === id) : undefined;
}

export function isInTunisia(lat: number, lon: number): boolean {
  const b = TUNISIA_BOUNDS;
  return lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east;
}
