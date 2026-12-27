"""Client météo.

- WEATHER_API_URL vide  -> données SIMULATED (aléatoires, pour la démo et les tests).
- WEATHER_API_URL défini -> appel d'une API de type Open-Meteo, par exemple
  https://api.open-meteo.com/v1/forecast  (relevés REAL, gratuit et sans clé).
  Testée contre l'API réelle : une valeur de pluie par heure (mm), dates en UTC.
"""
import logging
import random
from datetime import datetime, timedelta

import httpx

from app.config import settings
from app.models import ReadingSource, utcnow

logger = logging.getLogger(__name__)


def fetch_forecast(lat: float, lon: float, hours: int = 24) -> tuple[ReadingSource, list[tuple[datetime, float]]]:
    """Retourne (source, [(date UTC naïve, pluie en mm), ...])."""
    if settings.weather_api_url:
        try:
            return ReadingSource.REAL, _fetch_real(lat, lon, hours)
        except Exception as exc:
            logger.warning("API météo indisponible (%s) : bascule sur des données simulées", exc)
    return ReadingSource.SIMULATED, _simulate(hours)


def _simulate(hours: int) -> list[tuple[datetime, float]]:
    start = utcnow().replace(minute=0, second=0, microsecond=0) + timedelta(hours=1)
    return [(start + timedelta(hours=h), round(random.uniform(0, 8), 1)) for h in range(hours)]


def _fetch_real(lat: float, lon: float, hours: int) -> list[tuple[datetime, float]]:
    # forecast_days compte des journées entières à partir d'aujourd'hui 00:00 : on demande un jour
    # de plus, sinon le soir il ne reste presque aucune heure « à venir » dans la réponse.
    params = {"latitude": lat, "longitude": lon, "hourly": "precipitation",
              "forecast_days": min(16, -(-hours // 24) + 1), "timezone": "UTC"}
    if settings.weather_api_key:
        params["apikey"] = settings.weather_api_key
    response = httpx.get(settings.weather_api_url, params=params, timeout=10)
    response.raise_for_status()
    hourly = response.json()["hourly"]
    start = utcnow().replace(minute=0, second=0, microsecond=0)    # heure en cours comprise
    points = []
    for time_str, rain in zip(hourly["time"], hourly["precipitation"]):
        at = datetime.fromisoformat(time_str)
        if start <= at < start + timedelta(hours=hours):
            points.append((at, float(rain or 0.0)))
    return points
