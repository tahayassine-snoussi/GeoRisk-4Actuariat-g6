from fastapi import APIRouter, Body, Depends, HTTPException, Query
from pydantic import ValidationError
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import ReadingSource, ReadingType, Zone, utcnow
from app.schemas import EvaluationOut, WeatherSimulationIn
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


# Route du dossier (MS5) : POST /api/weather-simulations -> 201, 400, 404
api_router = APIRouter(prefix="/api", tags=["weather-simulations"])


@api_router.post("/weather-simulations", response_model=EvaluationOut, status_code=201,
                 responses={400: {"description": "Corps invalide"}, 404: {"description": "Zone inconnue"}})
def create_weather_simulation(body: dict = Body(..., examples=[{"zoneId": "Z01", "rainMm": 120}]),
                              db: Session = Depends(get_db)):
    """Démo (météo calme le jour J) : ajoute une prévision SIMULATED puis évalue la zone.

    Même effet que POST /risk/simulate/{zone_id}. Une 2e évaluation ORANGE ou RED consécutive
    (automatique ou manuelle) crée une alerte et publie hazard.alert.issued.
    """
    try:
        sim = WeatherSimulationIn.model_validate(body)
    except ValidationError as exc:                       # 400 (dossier) au lieu du 422 de FastAPI
        raise HTTPException(400, [f"{'.'.join(map(str, e['loc']))} : {e['msg']}" for e in exc.errors()])
    zone = get_zone_or_404(db, sim.zone_id)
    risk_service.add_reading(db, zone.id, ReadingType.FORECAST, ReadingSource.SIMULATED,
                             utcnow() + timedelta(hours=sim.hours_ahead), sim.rain_mm)
    return risk_service.evaluate_zone(db, zone)
