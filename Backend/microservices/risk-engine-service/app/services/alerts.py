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


def active_alert(db: Session, zone_id: str, now: datetime) -> HazardAlert | None:
    """Alerte en cours sur la zone : encore valable, en attente ou déjà confirmée par un sinistre payé.

    Une alerte CONFIRMED compte aussi : si la pluie continue après le paiement, c'est la même inondation.
    Sinon l'évaluation suivante enverrait une seconde alerte, donc un second pré-sinistre par contrat.
    """
    return db.scalars(
        select(HazardAlert).where(HazardAlert.zone_id == zone_id,
                                  HazardAlert.outcome.in_((Outcome.PENDING, Outcome.CONFIRMED)),
                                  HazardAlert.valid_to >= now)
        .order_by(HazardAlert.valid_from.desc())).first()
