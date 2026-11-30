from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import HazardAlert, Outcome


def close_expired_alerts(db: Session, now: datetime, zone_id: str | None = None) -> int:
    """Une alerte PENDING dont la validité est dépassée sans sinistre = FALSE_ALARM."""
    query = select(HazardAlert).where(HazardAlert.outcome == Outcome.PENDING,
                                      HazardAlert.valid_to < now)
    if zone_id:
        query = query.where(HazardAlert.zone_id == zone_id)
    expired = db.scalars(query).all()
    for alert in expired:
        alert.outcome = Outcome.FALSE_ALARM
    return len(expired)


def active_pending_alert(db: Session, zone_id: str, now: datetime) -> HazardAlert | None:
    return db.scalars(
        select(HazardAlert).where(HazardAlert.zone_id == zone_id,
                                  HazardAlert.outcome == Outcome.PENDING,
                                  HazardAlert.valid_to >= now)
        .order_by(HazardAlert.valid_from.desc())).first()
