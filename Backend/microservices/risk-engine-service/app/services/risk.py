from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import messaging
from app.models import (AlertLevel, HazardAlert, Level, ReadingSource, ReadingType,
                        WeatherReading, Zone, utcnow)
from app.schemas import EvaluationOut
from app.services import alerts as alerts_service
from app.services import scoring

ALERT_VALIDITY_HOURS = 24
DEFAULT_HORIZON_HOURS = 24


def evaluate_zone(db: Session, zone: Zone, horizon_hours: int = DEFAULT_HORIZON_HOURS,
                  now: datetime | None = None) -> EvaluationOut:
    """Évalue une zone : pluie prévue -> probabilité -> niveau -> alerte éventuelle.

    Règle (diagramme) : alerte si le niveau est au moins ORANGE sur DEUX évaluations
    consécutives (zone.last_level = niveau de l'évaluation précédente).
    """
    now = now or utcnow()
    alerts_service.close_expired_alerts(db, now, zone.id)

    rain_mm, count = db.execute(
        select(func.coalesce(func.sum(WeatherReading.rain_mm), 0.0), func.count(WeatherReading.id))
        .where(WeatherReading.zone_id == zone.id,
               WeatherReading.type == ReadingType.FORECAST,
               WeatherReading.at >= now,
               WeatherReading.at <= now + timedelta(hours=horizon_hours))).one()

    probability = scoring.compute_probability(rain_mm, zone.zone_score)
    level = scoring.level_for(probability)
    previous = zone.last_level

    alert, created, escalated = None, False, False
    if scoring.at_least_orange(level) and scoring.at_least_orange(previous):
        alert_level = AlertLevel(level.value)
        alert = alerts_service.active_pending_alert(db, zone.id, now)
        if alert is None:
            alert = HazardAlert(zone_id=zone.id, level=alert_level, probability=probability,
                                valid_from=now, valid_to=now + timedelta(hours=ALERT_VALIDITY_HOURS))
            db.add(alert)
            created = True
        else:  # alerte déjà active : on la met à jour au lieu d'en créer une seconde
            if scoring.LEVEL_RANK[level] > scoring.LEVEL_RANK[Level(alert.level.value)]:
                alert.level = alert_level
                escalated = True          # ORANGE -> RED : MS2 et MS4 doivent le savoir
            alert.probability = max(alert.probability, probability)
            alert.valid_to = now + timedelta(hours=ALERT_VALIDITY_HOURS)

    zone.last_level = level
    zone.last_probability = probability
    db.commit()
    if alert is not None:
        db.refresh(alert)
    db.refresh(zone)
    if created or escalated:              # après le commit, comme risk.zone.updated
        messaging.publish_hazard_alert_issued(alert)

    return EvaluationOut(zone_id=zone.id, zone_score=zone.zone_score, rain_mm_horizon=round(rain_mm, 2),
                         readings_used=count, probability=probability, level=level,
                         previous_level=previous, alert_created=created, alert=alert)


def add_reading(db: Session, zone_id: str, type_: ReadingType, source: ReadingSource,
                at: datetime, rain_mm: float) -> WeatherReading:
    reading = WeatherReading(zone_id=zone_id, type=type_, source=source, at=at, rain_mm=rain_mm)
    db.add(reading)
    db.commit()
    db.refresh(reading)
    return reading
