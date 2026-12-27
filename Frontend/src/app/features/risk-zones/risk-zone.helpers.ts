import { HttpErrorResponse } from '@angular/common/http';
import { RiskLevel } from '@core/models';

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
