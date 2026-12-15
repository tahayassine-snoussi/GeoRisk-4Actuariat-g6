import { HttpErrorResponse } from '@angular/common/http';
import { ServiceDegradedError } from '@core/api/degraded';
import { zoneById } from '@core/data/tunisia-zones';
import { Quote, QuoteStatus } from '@core/models';

export type StatusTone = 'teal' | 'green' | 'muted';

export const STATUS_META: Record<QuoteStatus, { label: string; tone: StatusTone; icon: string }> = {
  VALID: { label: 'Valide', tone: 'teal', icon: 'schedule' },
  ACCEPTED: { label: 'Accepté', tone: 'green', icon: 'verified' },
  EXPIRED: { label: 'Expiré', tone: 'muted', icon: 'event_busy' },
};

export type ScoreLevel = 'low' | 'medium' | 'high';

/** Risk level of a zone score (0-100), for the colour of the gauge. */
export function scoreLevel(score: number): ScoreLevel {
  if (score >= 60) return 'high';
  if (score >= 30) return 'medium';
  return 'low';
}

export const SCORE_LABEL: Record<ScoreLevel, string> = {
  low: 'Risque faible',
  medium: 'Risque modéré',
  high: 'Risque élevé',
};

/** Days left before `validUntil` (ISO date "YYYY-MM-DD"); negative once the date is past. */
export function daysLeft(validUntil: string, today = new Date()): number {
  const [y, m, d] = validUntil.split('-').map(Number);
  const end = new Date(y, m - 1, d);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((end.getTime() - start.getTime()) / 86_400_000);
}

/** Fees, margin and tax added on top of the pure premium. */
export function loading(quote: Quote): number {
  return quote.annualPremium - quote.purePremium;
}

/** Annual premium per thousand dinars insured (‰), the usual home-insurance rate. */
export function ratePerMille(quote: Quote): number {
  return quote.insuredValue > 0 ? (quote.annualPremium / quote.insuredValue) * 1000 : 0;
}

/** VALID first, then the most recent (highest id). */
export function sortQuotes(quotes: Quote[]): Quote[] {
  const order: Record<QuoteStatus, number> = { VALID: 0, ACCEPTED: 1, EXPIRED: 2 };
  return [...quotes].sort((a, b) => order[a.status] - order[b.status] || b.id - a.id);
}

/** "Z02 · Ariana" for a zone known by MS5, otherwise the raw id. */
export function zoneLabel(zoneId: string | null | undefined): string {
  if (!zoneId) return '';
  const zone = zoneById(zoneId);
  return zone ? `${zone.id} · ${zone.name}` : zoneId;
}

/** Readable message for an MS3 error (Spring Boot answers { message } since include-message=always). */
export function quoteErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ServiceDegradedError) {
    return 'Le service de tarification est momentanément indisponible. Réessayez dans un instant.';
  }
  if (error instanceof HttpErrorResponse) {
    const body = error.error as { message?: unknown } | null;
    if (typeof body?.message === 'string' && body.message) return body.message;
    if (error.status === 0) return 'Serveur injoignable. Vérifiez que la gateway est démarrée.';
    if (error.status === 403) return 'Accès refusé.';
    if (error.status === 404) return 'Ce devis est introuvable.';
    return fallback;
  }
  if (error instanceof Error && error.message) return error.message; // mock errors
  return fallback;
}
