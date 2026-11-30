"""Calculs purs (sans base de données) : score de zone, probabilité, niveau.

Toutes les valeurs ci-dessous sont des paramètres de départ : à ajuster avec le groupe.
"""
from app.models import Level

# --- zone_score (0..100) : vulnérabilité structurelle de la zone ---
ALTITUDE_SAFE_M = 50.0       # au-dessus : plus de risque lié à l'altitude
RIVER_SAFE_KM = 10.0         # au-delà : plus de risque lié au cours d'eau
FLOODS_SATURATION = 5        # nombre d'inondations passées qui sature le critère
CLAIMS_SATURATION_TND = 500_000.0

W_ALTITUDE = 30
W_RIVER = 30
W_FLOODS = 25
W_CLAIMS = 15

# --- probabilité d'inondation (0..1) ---
RAIN_SATURATION_MM = 100.0   # pluie cumulée qui sature l'indicateur

# Seuils de niveau : probabilité < seuil => niveau
LEVEL_THRESHOLDS = [(0.25, Level.GREEN), (0.50, Level.YELLOW), (0.75, Level.ORANGE)]

LEVEL_RANK = {Level.GREEN: 0, Level.YELLOW: 1, Level.ORANGE: 2, Level.RED: 3}


def _clamp(value: float, low: float = 0.0, high: float = 1.0) -> float:
    return max(low, min(high, value))


def compute_zone_score(altitude_m: float, river_distance_km: float,
                       past_flood_count: int, claims_paid_total: float) -> int:
    altitude = _clamp((ALTITUDE_SAFE_M - altitude_m) / ALTITUDE_SAFE_M)
    river = _clamp(1 - river_distance_km / RIVER_SAFE_KM)
    floods = _clamp(past_flood_count / FLOODS_SATURATION)
    claims = _clamp(claims_paid_total / CLAIMS_SATURATION_TND)
    score = (W_ALTITUDE * altitude + W_RIVER * river
             + W_FLOODS * floods + W_CLAIMS * claims)
    return round(score)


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
