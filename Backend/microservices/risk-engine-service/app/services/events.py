"""Traitement des événements entrants (claim.settled).

La fonction est appelée par le consommateur RabbitMQ (app/consumer.py, clé claim.settled)
et par POST /events/claim-settled (tests et démo), avec la même logique.
"""
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import HazardAlert, Outcome, ProcessedEvent, utcnow
from app.schemas import ClaimSettledEvent, EventResult
from app.services import alerts as alerts_service
from app.services.zones import get_zone_or_404, notify_if_changed, refresh_score


def process_claim_settled(db: Session, event: ClaimSettledEvent) -> EventResult:
    zone = get_zone_or_404(db, event.zone_id)

    if db.get(ProcessedEvent, event.event_id) is not None:
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    now = utcnow()
    previous_score = zone.zone_score
    db.add(ProcessedEvent(event_id=event.event_id))

    # 1) Apprendre : un sinistre réel confirme les alertes encore en attente sur la zone
    # TODO (Molka, module alertes) : si event.alert_id est renseigné, ne confirmer que cette alerte
    alerts_service.close_expired_alerts(db, now, zone.id)  # les expirées sont des fausses alertes
    pending = db.scalars(select(HazardAlert).where(HazardAlert.zone_id == zone.id,
                                                   HazardAlert.outcome == Outcome.PENDING)).all()
    for alert in pending:
        alert.outcome = Outcome.CONFIRMED

    # 2) Recalculer le score (dossier) : score = min(100, s0 + min(20, 5 x N)),
    #    N = alertes confirmées sur 12 mois. s0 (statique) ne change pas : on ne touche
    #    pas à past_flood_count. Le montant est gardé pour information (claims_paid_total).
    zone.claims_paid_total = (zone.claims_paid_total or 0.0) + event.amount
    refresh_score(db, zone)

    try:
        db.commit()
    except IntegrityError:  # même event_id traité en parallèle
        db.rollback()
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    notify_if_changed(zone, previous_score)   # après le commit : risk.zone.updated vers MS3
    return EventResult(event_id=event.event_id, status="PROCESSED", zone_id=zone.id,
                       zone_score=zone.zone_score, alerts_confirmed=len(pending))
