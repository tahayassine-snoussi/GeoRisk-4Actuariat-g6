"""Traitement des événements entrants (claim.settled).

La fonction est appelée par POST /events/claim-settled aujourd'hui, et pourra l'être
par le consommateur RabbitMQ plus tard, sans changer la logique.
"""
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import HazardAlert, Outcome, ProcessedEvent, utcnow
from app.schemas import ClaimSettledEvent, EventResult
from app.services import alerts as alerts_service
from app.services.zones import get_zone_or_404, refresh_score


def process_claim_settled(db: Session, event: ClaimSettledEvent) -> EventResult:
    zone = get_zone_or_404(db, event.zone_id)

    if db.get(ProcessedEvent, event.event_id) is not None:
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    now = utcnow()
    db.add(ProcessedEvent(event_id=event.event_id))

    # 1) Apprendre : un sinistre réel confirme les alertes encore en attente sur la zone
    alerts_service.close_expired_alerts(db, now, zone.id)  # les expirées sont des fausses alertes
    pending = db.scalars(select(HazardAlert).where(HazardAlert.zone_id == zone.id,
                                                   HazardAlert.outcome == Outcome.PENDING)).all()
    for alert in pending:
        alert.outcome = Outcome.CONFIRMED

    # 2) Recalculer le score de la zone après le sinistre
    zone.claims_paid_total = (zone.claims_paid_total or 0.0) + event.amount
    zone.past_flood_count += 1
    refresh_score(zone)

    try:
        db.commit()
    except IntegrityError:  # même event_id traité en parallèle
        db.rollback()
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    return EventResult(event_id=event.event_id, status="PROCESSED", zone_id=zone.id,
                       zone_score=zone.zone_score, alerts_confirmed=len(pending))
