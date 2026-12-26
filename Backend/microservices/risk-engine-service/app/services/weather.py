"""Ingestion météo : enregistre les prévisions de pluie d'une zone.

Règle anti-doublon : une prévision REAL récupérée remplace les prévisions REAL encore à venir de la
zone (on ne les additionne pas : sinon chaque récupération recompterait la même pluie). Les relevés
SIMULATED (démo, POST /risk/simulate ou /api/weather-simulations) et OBSERVED ne sont pas touchés.
"""
import logging

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.clients import weather as weather_client
from app.models import ReadingSource, ReadingType, WeatherReading, Zone, utcnow

logger = logging.getLogger(__name__)


def refresh_forecast(db: Session, zone: Zone, hours: int = 24,
                     allow_simulated: bool = True) -> tuple[ReadingSource | None, list[WeatherReading]]:
    """Récupère la prévision de la zone et l'enregistre.

    allow_simulated=False (évaluation automatique) : si l'API ne répond pas, on n'enregistre rien,
    pour ne pas ajouter de pluie aléatoire à chaque cycle. Retourne (source, relevés enregistrés).
    """
    source, points = weather_client.fetch_forecast(zone.center_lat, zone.center_lon, hours)
    if source != ReadingSource.REAL and not allow_simulated:
        return None, []

    if source == ReadingSource.REAL:
        start = utcnow().replace(minute=0, second=0, microsecond=0)
        db.execute(delete(WeatherReading).where(
            WeatherReading.zone_id == zone.id,
            WeatherReading.type == ReadingType.FORECAST,
            WeatherReading.source == ReadingSource.REAL,
            WeatherReading.at >= start))

    readings = [WeatherReading(zone_id=zone.id, type=ReadingType.FORECAST, source=source,
                               at=at, rain_mm=rain) for at, rain in points]
    db.add_all(readings)
    db.commit()
    for r in readings:
        db.refresh(r)
    return source, readings
