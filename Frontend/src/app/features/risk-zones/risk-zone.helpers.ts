import { HttpErrorResponse } from '@angular/common/http';
import { ServiceDegradedError } from '@core/api/degraded';
import { RiskAlertOutcome, RiskLevel } from '@core/models';

/**
 * MS5 handles two different notions (see the technical file):
 *  - the zone score (0-100), structural, used for the premium;
 *  - the current level, from the forecast rain, used for the warnings.
 */
export const LEVEL_META: Record<RiskLevel, { label: string; icon: string; advice: string }> = {
  GREEN: {
    label: 'Pas de vigilance',
    icon: 'check_circle',
    advice: 'Aucune pluie dangereuse prévue pour le moment.',
  },
  YELLOW: {
    label: 'Vigilance jaune',
    icon: 'info',
    advice: 'Des pluies sont prévues : restez attentif à la météo.',
  },
  ORANGE: {
    label: 'Vigilance orange',
    icon: 'warning',
    advice: 'Risque d’inondation : mettez vos biens de valeur en hauteur et suivez la météo.',
  },
  RED: {
    label: 'Vigilance rouge',
    icon: 'flood',
    advice:
      'Risque d’inondation très élevé : évitez de vous déplacer et suivez les consignes des autorités.',
  },
};

/** ORANGE and RED deserve a banner. */
export function isWarning(level: RiskLevel): boolean {
  return level === 'ORANGE' || level === 'RED';
}

export function riskErrorMessage(error: unknown): string {
  if (error instanceof HttpErrorResponse && error.status === 0) {
    return 'Le serveur est injoignable. Vérifiez votre connexion puis réessayez.';
  }
  return 'Le service d’analyse du risque ne répond pas pour le moment. Réessayez dans un instant.';
}

/** Badge colour of a level (data-tone, see policies.scss and risk-zones-admin.page.scss). */
export const LEVEL_TONE: Record<RiskLevel, string> = {
  GREEN: 'green',
  YELLOW: 'warning',
  ORANGE: 'orange',
  RED: 'red',
};

export function simulationErrorMessage(error: unknown): string {
  if (error instanceof ServiceDegradedError) {
    // The gateway may stop waiting while MS5 still records the rain: never suggest a blind retry.
    return 'Le service d’analyse du risque n’a pas répondu. Actualisez les zones avant de relancer : la pluie a peut-être été enregistrée.';
  }
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0)
      return 'Le serveur est injoignable. Actualisez les zones avant de relancer.';
    if (error.status === 400) return 'La simulation est refusée : vérifiez la pluie et le délai.';
    if (error.status === 401) return 'Votre session a expiré, reconnectez-vous.';
    if (error.status === 403)
      return 'Accès refusé : la simulation est réservée aux administrateurs.';
    if (error.status === 404) return 'Cette zone n’existe plus. Actualisez la page.';
  }
  return 'La simulation a échoué. Actualisez les zones avant de relancer.';
}

export const OUTCOME_META: Record<RiskAlertOutcome, { label: string; tone: string; icon: string }> =
  {
    PENDING: { label: 'En attente', tone: 'navy', icon: 'schedule' },
    CONFIRMED: { label: 'Confirmée', tone: 'green', icon: 'verified' },
    FALSE_ALARM: { label: 'Fausse alerte', tone: 'muted', icon: 'cancel' },
  };

/** MS5 sends UTC dates without "Z"; without this, the browser would read them as local time. */
export function utcDate(value: string): Date {
  return new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
}

export function zoneErrorMessage(error: unknown): string {
  if (error instanceof ServiceDegradedError) {
    return 'Le service d’analyse du risque n’a pas répondu. Actualisez la page avant de recommencer.';
  }
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'Le serveur est injoignable. Réessayez dans un instant.';
    if (error.status === 401) return 'Votre session a expiré, reconnectez-vous.';
    if (error.status === 403) return 'Accès refusé : réservé aux administrateurs.';
    if (error.status === 404) return 'Cette zone n’existe plus. Actualisez la page.';
    if (error.status === 409) return 'Cette zone existe déjà.';
    if (error.status === 422) return 'Certaines valeurs sont refusées : vérifiez le formulaire.';
  }
  return 'L’opération a échoué. Réessayez dans un instant.';
}
