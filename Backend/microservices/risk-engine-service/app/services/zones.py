from fastapi import HTTPException
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import messaging
from app.models import HazardAlert, Outcome, Zone, utcnow
from app.schemas import ZoneCreate, ZoneUpdate
from app.services import scoring

# Zones de démonstration V1 (valeurs indicatives, à remplacer par vos données)
# (id, nom, lat, lon, altitude_m, distance_cours_d_eau_km, inondations_passées)
DEMO_ZONES = [
    ("Z01", "Tunis Centre", 36.8065, 10.1815, 10, 1.5, 3),
    ("Z02", "Ariana", 36.8665, 10.1647, 20, 2.0, 2),
    ("Z03", "Ben Arous", 36.7531, 10.2189, 15, 1.0, 4),
    ("Z04", "Manouba", 36.8101, 10.0863, 25, 0.8, 3),
    ("Z05", "Nabeul", 36.4513, 10.7357, 30, 3.0, 4),
    ("Z06", "Sousse", 35.8256, 10.6084, 15, 4.0, 2),
    ("Z07", "Sfax", 34.7406, 10.7603, 10, 6.0, 2),
    ("Z08", "Bizerte", 37.2744, 9.8739, 8, 3.5, 1),
    ("Z09", "Gabès", 33.8815, 10.0982, 5, 5.0, 2),
    ("Z10", "Jendouba", 36.5011, 8.7802, 140, 0.5, 3),
]


def seed_zones(db: Session) -> int:
    if db.scalars(select(Zone.id).limit(1)).first() is not None:
        return 0
    for zid, name, lat, lon, alt, river, floods in DEMO_ZONES:
        zone = Zone(id=zid, name=name, center_lat=lat, center_lon=lon, altitude_m=alt,
                    river_distance_km=river, past_flood_count=floods)
        db.add(zone)
        refresh_score(db, zone)
    db.commit()
    return len(DEMO_ZONES)


def count_confirmed_alerts(db: Session, zone_id: str, now: datetime | None = None) -> int:
    """N du dossier : alertes CONFIRMED de la zone émises sur les 12 derniers mois."""
    since = (now or utcnow()) - timedelta(days=scoring.CONFIRMED_ALERTS_WINDOW_DAYS)
    return db.scalar(select(func.count()).select_from(HazardAlert).where(
        HazardAlert.zone_id == zone_id,
        HazardAlert.outcome == Outcome.CONFIRMED,
        HazardAlert.valid_from >= since)) or 0


def refresh_score(db: Session, zone: Zone) -> None:
    """score = min(100, s0 + min(20, 5 x N)) ; s0 = score statique de la zone."""
    db.flush()   # les alertes confirmées dans la même transaction doivent être comptées
    static = scoring.compute_static_score(zone.altitude_m, zone.river_distance_km,
                                          zone.past_flood_count)
    zone.zone_score = scoring.compute_zone_score(static, count_confirmed_alerts(db, zone.id))


def notify_if_changed(zone: Zone, previous_score: int | None) -> None:
    """Après le commit : publie risk.zone.updated si le score a changé (MS3 met son cache à jour)."""
    if zone.zone_score != previous_score:
        messaging.publish_zone_updated(zone.id, zone.zone_score, previous_score)


def get_zone_or_404(db: Session, zone_id: str) -> Zone:
    zone = db.get(Zone, zone_id)
    if zone is None:
        raise HTTPException(404, f"Zone {zone_id} introuvable")
    return zone


def _next_id(db: Session) -> str:
    numbers = [int(i[1:]) for i in db.scalars(select(Zone.id)).all() if i[1:].isdigit()]
    return f"Z{(max(numbers) + 1) if numbers else 1:02d}"


def create_zone(db: Session, data: ZoneCreate) -> Zone:
    zone_id = data.id or _next_id(db)
    if db.get(Zone, zone_id) is not None:
        raise HTTPException(409, f"La zone {zone_id} existe déjà")
    zone = Zone(id=zone_id, **data.model_dump(exclude={"id"}))
    db.add(zone)
    refresh_score(db, zone)
    db.commit()
    db.refresh(zone)
    notify_if_changed(zone, None)          # nouvelle zone : MS3 peut l'ajouter à son cache
    return zone


def update_zone(db: Session, zone_id: str, data: ZoneUpdate) -> Zone:
    zone = get_zone_or_404(db, zone_id)
    previous = zone.zone_score
    for field, value in data.model_dump().items():
        setattr(zone, field, value)
    refresh_score(db, zone)
    db.commit()
    db.refresh(zone)
    notify_if_changed(zone, previous)
    return zone


def delete_zone(db: Session, zone_id: str) -> None:
    db.delete(get_zone_or_404(db, zone_id))  # cascade : relevés et alertes
    db.commit()
