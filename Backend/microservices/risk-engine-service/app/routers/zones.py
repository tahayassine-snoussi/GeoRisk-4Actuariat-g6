from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Zone
from app.schemas import ZoneCreate, ZoneOut, ZoneScoreOut, ZoneUpdate
from app.services import zones as zones_service

router = APIRouter(prefix="/zones", tags=["zones"])


@router.get("", response_model=list[ZoneOut])
def list_zones(db: Session = Depends(get_db)):
    return db.scalars(select(Zone).order_by(Zone.id)).all()


@router.get("/{zone_id}", response_model=ZoneOut)
def get_zone(zone_id: str, db: Session = Depends(get_db)):
    return zones_service.get_zone_or_404(db, zone_id)


@router.get("/{zone_id}/score", response_model=ZoneScoreOut)
def get_zone_score(zone_id: str, db: Session = Depends(get_db)):
    """Pour le pricing-service (ZoneRiskCache) : id de zone + score entier 0..100."""
    zone = zones_service.get_zone_or_404(db, zone_id)
    return ZoneScoreOut(zone_id=zone.id, score=zone.zone_score)


@router.post("", response_model=ZoneOut, status_code=201)
def create_zone(payload: ZoneCreate, db: Session = Depends(get_db)):
    return zones_service.create_zone(db, payload)


@router.put("/{zone_id}", response_model=ZoneOut)
def update_zone(zone_id: str, payload: ZoneUpdate, db: Session = Depends(get_db)):
    return zones_service.update_zone(db, zone_id, payload)


@router.delete("/{zone_id}", status_code=204)
def delete_zone(zone_id: str, db: Session = Depends(get_db)):
    zones_service.delete_zone(db, zone_id)
