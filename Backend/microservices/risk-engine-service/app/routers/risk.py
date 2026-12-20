from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ReadingSource, ReadingType, Zone, utcnow
from app.schemas import EvaluationOut
from app.services import risk as risk_service
from app.services.zones import get_zone_or_404
from datetime import timedelta

router = APIRouter(prefix="/risk", tags=["risk"])


@router.post("/evaluate", response_model=list[EvaluationOut])
def evaluate_all(horizon_hours: int = Query(24, ge=1, le=72), db: Session = Depends(get_db)):
    """Évalue toutes les zones (à appeler périodiquement)."""
    zones = db.scalars(select(Zone).order_by(Zone.id)).all()
    return [risk_service.evaluate_zone(db, z, horizon_hours) for z in zones]


@router.get("/scheduler")
def scheduler_status():
    """État de l'évaluation automatique : intervalle, dernier cycle, prochain cycle."""
    from app import scheduler
    return scheduler.state


@router.post("/evaluate/{zone_id}", response_model=EvaluationOut)
def evaluate_zone(zone_id: str, horizon_hours: int = Query(24, ge=1, le=72),
                  db: Session = Depends(get_db)):
    return risk_service.evaluate_zone(db, get_zone_or_404(db, zone_id), horizon_hours)


@router.post("/simulate/{zone_id}", response_model=EvaluationOut)
def simulate(zone_id: str, rain_mm: float = Query(..., ge=0, description="Pluie prévue (mm)"),
             db: Session = Depends(get_db)):
    """Démo : ajoute une prévision SIMULATED (dans 1 h) puis évalue la zone."""
    zone = get_zone_or_404(db, zone_id)
    risk_service.add_reading(db, zone.id, ReadingType.FORECAST, ReadingSource.SIMULATED,
                             utcnow() + timedelta(hours=1), rain_mm)
    return risk_service.evaluate_zone(db, zone)
