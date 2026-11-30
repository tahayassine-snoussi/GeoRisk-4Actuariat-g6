from datetime import timedelta, timezone

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.clients import weather as weather_client
from app.database import get_db
from app.models import ReadingType, WeatherReading, utcnow
from app.schemas import WeatherReadingCreate, WeatherReadingOut
from app.services import risk as risk_service
from app.services.zones import get_zone_or_404

router = APIRouter(prefix="/weather", tags=["weather"])


@router.post("/readings", response_model=WeatherReadingOut, status_code=201)
def create_reading(payload: WeatherReadingCreate, db: Session = Depends(get_db)):
    get_zone_or_404(db, payload.zone_id)
    at = payload.at
    if at is None:
        at = utcnow() + (timedelta(hours=1) if payload.type == ReadingType.FORECAST else timedelta())
    elif at.tzinfo is not None:
        at = at.astimezone(timezone.utc).replace(tzinfo=None)
    return risk_service.add_reading(db, payload.zone_id, payload.type, payload.source,
                                    at, payload.rain_mm)


@router.get("/readings", response_model=list[WeatherReadingOut])
def list_readings(zone_id: str | None = None, type: ReadingType | None = None,
                  limit: int = Query(100, ge=1, le=1000), db: Session = Depends(get_db)):
    query = select(WeatherReading).order_by(WeatherReading.at.desc()).limit(limit)
    if zone_id:
        query = query.where(WeatherReading.zone_id == zone_id)
    if type:
        query = query.where(WeatherReading.type == type)
    return db.scalars(query).all()


@router.post("/fetch/{zone_id}", response_model=list[WeatherReadingOut], status_code=201)
def fetch_forecast(zone_id: str, hours: int = Query(24, ge=1, le=72), db: Session = Depends(get_db)):
    """Récupère la prévision (API météo, sinon simulée) et l'enregistre pour la zone."""
    zone = get_zone_or_404(db, zone_id)
    source, points = weather_client.fetch_forecast(zone.center_lat, zone.center_lon, hours)
    return [risk_service.add_reading(db, zone.id, ReadingType.FORECAST, source, at, rain)
            for at, rain in points]
