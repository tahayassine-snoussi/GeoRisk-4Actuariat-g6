from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import HazardAlert, Outcome, utcnow
from app.schemas import AlertOut, AlertOutcomeUpdate, AlertStatsOut
from app.services import alerts as alerts_service

router = APIRouter(prefix="/alerts", tags=["alerts"])


@router.get("", response_model=list[AlertOut])
def list_alerts(zone_id: str | None = None, outcome: Outcome | None = None,
                active_only: bool = False, db: Session = Depends(get_db)):
    query = select(HazardAlert).order_by(HazardAlert.valid_from.desc())
    if zone_id:
        query = query.where(HazardAlert.zone_id == zone_id)
    if outcome:
        query = query.where(HazardAlert.outcome == outcome)
    if active_only:
        query = query.where(HazardAlert.valid_to >= utcnow())
    return db.scalars(query).all()


@router.get("/stats", response_model=AlertStatsOut)
def stats(db: Session = Depends(get_db)):
    """Qualité du score : part des alertes confirmées par un sinistre réel."""
    counts = dict(db.execute(select(HazardAlert.outcome, func.count()).group_by(HazardAlert.outcome)).all())
    confirmed = counts.get(Outcome.CONFIRMED, 0)
    false_alarm = counts.get(Outcome.FALSE_ALARM, 0)
    judged = confirmed + false_alarm
    return AlertStatsOut(total=sum(counts.values()), pending=counts.get(Outcome.PENDING, 0),
                         confirmed=confirmed, false_alarm=false_alarm,
                         precision=round(confirmed / judged, 2) if judged else None)


@router.post("/close-expired")
def close_expired(db: Session = Depends(get_db)):
    """Passe en FALSE_ALARM les alertes expirées sans sinistre."""
    closed = alerts_service.close_expired_alerts(db, utcnow())
    db.commit()
    return {"closed": closed}


@router.get("/{alert_id}", response_model=AlertOut)
def get_alert(alert_id: str, db: Session = Depends(get_db)):
    alert = db.get(HazardAlert, alert_id)
    if alert is None:
        raise HTTPException(404, f"Alerte {alert_id} introuvable")
    return alert


@router.patch("/{alert_id}/outcome", response_model=AlertOut)
def set_outcome(alert_id: str, payload: AlertOutcomeUpdate, db: Session = Depends(get_db)):
    alert = get_alert(alert_id, db)
    alert.outcome = payload.outcome
    db.commit()
    db.refresh(alert)
    return alert
