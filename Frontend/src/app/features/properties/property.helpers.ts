import { HttpErrorResponse } from '@angular/common/http';
import { zoneById } from '@core/data/tunisia-zones';
import { StatutPropriete, TypeLogement } from '@core/models';

/** Same bounds as ProprieteServiceImpl.verifierValeur on the backend. */
export const VALEUR_MIN = 20_000;
export const VALEUR_MAX = 2_000_000;

export const TYPE_META: Record<TypeLogement, { label: string; icon: string }> = {
  APPARTEMENT: { label: 'Appartement', icon: 'apartment' },
  MAISON: { label: 'Maison', icon: 'house' },
  VILLA: { label: 'Villa', icon: 'villa' },
};

export const TYPE_OPTIONS = (Object.keys(TYPE_META) as TypeLogement[]).map((value) => ({
  value,
  ...TYPE_META[value],
}));

export type StatutTone = 'navy' | 'teal' | 'green';

export const STATUT_META: Record<StatutPropriete, { label: string; tone: StatutTone; icon: string }> =
  {
    ENREGISTREE: { label: 'Enregistrée', tone: 'navy', icon: 'inventory_2' },
    TARIFEE: { label: 'Tarifée', tone: 'teal', icon: 'request_quote' },
    ASSUREE: { label: 'Assurée', tone: 'green', icon: 'verified_user' },
  };

/** Readable message for an error coming from the API (backend answers { message } when it can). */
export function httpMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { message?: unknown } | null;
    if (typeof body?.message === 'string' && body.message) return body.message;
    if (error.status === 0) return 'Serveur injoignable. Vérifiez que la gateway est démarrée.';
    if (error.status === 403) return 'Accès refusé.';
    if (error.status === 404) return 'Cette propriété est introuvable.';
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message; // mock errors
  return fallback;
}

/** Lower-case without accents, for the search box. */
export function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** "Z02 · Ariana" for a known zone id, otherwise the raw id. */
export function zoneLabel(zoneId: string | null | undefined): string {
  if (!zoneId) return '';
  const zone = zoneById(zoneId);
  return zone ? `${zone.id} · ${zone.name}` : zoneId;
}
