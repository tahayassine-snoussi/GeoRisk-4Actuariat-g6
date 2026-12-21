"""Calculs purs (sans base de données) : score de zone, probabilité, niveau.

Toutes les valeurs ci-dessous sont des paramètres de départ : à ajuster avec le groupe.
"""
from app.models import Level

# --- score statique s0 (0..85) : vulnérabilité structurelle de la zone ---
ALTITUDE_SAFE_M = 50.0       # au-dessus : plus de risque lié à l'altitude
RIVER_SAFE_KM = 10.0         # au-delà : plus de risque lié au cours d'eau
FLOODS_SATURATION = 5        # nombre d'inondations passées qui sature le critère

W_ALTITUDE = 30
W_RIVER = 30
W_FLOODS = 25

# --- score de zone (dossier, MS5) : score = min(100, s0 + min(20, 5 x N)) ---
# N = nombre d'alertes CONFIRMED (confirmées par un sinistre payé) sur les 12 derniers mois
CONFIRMED_ALERT_BONUS = 5          # points ajoutés par alerte confirmée
CONFIRMED_ALERTS_BONUS_MAX = 20    # plafond du bonus
CONFIRMED_ALERTS_WINDOW_DAYS = 365
SCORE_MAX = 100

# --- probabilité d'inondation (0..1) ---
RAIN_SATURATION_MM = 100.0   # pluie cumulée qui sature l'indicateur

# Seuils de niveau : probabilité < seuil => niveau
LEVEL_THRESHOLDS = [(0.25, Level.GREEN), (0.50, Level.YELLOW), (0.75, Level.ORANGE)]

LEVEL_RANK = {Level.GREEN: 0, Level.YELLOW: 1, Level.ORANGE: 2, Level.RED: 3}


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def compute_static_score(altitude_m: float, river_distance_km: float, past_flood_count: int) -> int:
    """s0 : altitude basse, proximité d'un cours d'eau, inondations passées (0..85)."""
    altitude = _clamp((ALTITUDE_SAFE_M - altitude_m) / ALTITUDE_SAFE_M)
    river = _clamp(1 - river_distance_km / RIVER_SAFE_KM)
    floods = _clamp(past_flood_count / FLOODS_SATURATION)
    return round(W_ALTITUDE * altitude + W_RIVER * river + W_FLOODS * floods)


def compute_zone_score(static_score: int, confirmed_alerts_12m: int) -> int:
    """Dossier : score = min(100, s0 + min(20, 5 x N)), N = alertes confirmées sur 12 mois."""
    bonus = min(CONFIRMED_ALERTS_BONUS_MAX, CONFIRMED_ALERT_BONUS * max(0, confirmed_alerts_12m))
    return min(SCORE_MAX, static_score + bonus)


def compute_probability(rain_mm: float, zone_score: int) -> float:
    """La pluie fait la probabilité de base ; la vulnérabilité de la zone l'amplifie (x0.5 à x1)."""
    rain = _clamp(rain_mm / RAIN_SATURATION_MM)
    vulnerability = 0.5 + 0.5 * (zone_score / 100)
    return round(rain * vulnerability, 3)


def level_for(probability: float) -> Level:
    for threshold, level in LEVEL_THRESHOLDS:
        if probability < threshold:
            return level
    return Level.RED


def at_least_orange(level: Level) -> bool:
    return LEVEL_RANK[level] >= LEVEL_RANK[Level.ORANGE]
