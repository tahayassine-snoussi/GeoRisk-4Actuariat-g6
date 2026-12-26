"""Traitement des événements entrants de MS4 (claim.settled, claim.preclaim.dismissed).

Les fonctions sont appelées par le consommateur RabbitMQ (app/consumer.py) et par
POST /events/... (tests et démo), avec la même logique.
"""
import logging

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import HazardAlert, Outcome, ProcessedEvent, utcnow
from app.schemas import ClaimSettledEvent, EventResult, PreclaimDismissedEvent
from app.services import alerts as alerts_service
from app.services.zones import get_zone_or_404, notify_if_changed, refresh_score

logger = logging.getLogger(__name__)


def _alert_of_zone(db: Session, alert_id: str | None, zone_id: str) -> HazardAlert | None:
    """L'alerte citée par MS4, ou None si elle est absente, inconnue ou d'une autre zone."""
    if not alert_id:
        return None
    alert = db.get(HazardAlert, alert_id)
    if alert is None or alert.zone_id != zone_id:
        logger.warning("Alerte %s introuvable dans la zone %s", alert_id, zone_id)
        return None
    return alert


def process_claim_settled(db: Session, event: ClaimSettledEvent) -> EventResult:
    zone = get_zone_or_404(db, event.zone_id)

    if db.get(ProcessedEvent, event.event_id) is not None:
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    now = utcnow()
    previous_score = zone.zone_score
    db.add(ProcessedEvent(event_id=event.event_id))

    # 1) Apprendre : un sinistre réel confirme l'alerte qui l'a ouvert (alertId), même si elle a expiré
    #    entre-temps en FALSE_ALARM : le paiement arrive souvent plus de 24 h après l'alerte.
    #    Sans alertId (déclaration du propriétaire) : les alertes encore en attente sur la zone.
    alerts_service.close_expired_alerts(db, now, zone.id)  # les expirées sont des fausses alertes
    alert = _alert_of_zone(db, event.alert_id, zone.id)
    if alert is not None:
        to_confirm = [alert] if alert.outcome != Outcome.CONFIRMED else []
    else:
        to_confirm = db.scalars(select(HazardAlert).where(HazardAlert.zone_id == zone.id,
                                                          HazardAlert.outcome == Outcome.PENDING)).all()
    for item in to_confirm:
        item.outcome = Outcome.CONFIRMED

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
                       zone_score=zone.zone_score, alerts_confirmed=len(to_confirm))


def process_preclaim_dismissed(db: Session, event: PreclaimDismissedEvent) -> EventResult:
    """Le propriétaire écarte son pré-sinistre : l'alerte devient FALSE_ALARM (dossier), mais seulement
    à son expiration et si aucun sinistre n'est payé d'ici là (close_expired_alerts).

    Pourquoi attendre : l'alerte concerne toute la zone (un voisin peut avoir été inondé), et si elle
    était fermée pendant que la pluie continue, l'évaluation suivante enverrait une nouvelle alerte,
    donc un nouveau pré-sinistre à tous les assurés de la zone.
    Une alerte CONFIRMED le reste. Le score ne change pas : seules les alertes confirmées comptent.
    """
    zone = get_zone_or_404(db, event.zone_id)

    if db.get(ProcessedEvent, event.event_id) is not None:
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    db.add(ProcessedEvent(event_id=event.event_id))
    alerts_service.close_expired_alerts(db, utcnow(), zone.id)

    alert = _alert_of_zone(db, event.alert_id, zone.id)
    outcome = alert.outcome if alert else None

    try:
        db.commit()
    except IntegrityError:  # même event_id traité en parallèle
        db.rollback()
        return EventResult(event_id=event.event_id, status="ALREADY_PROCESSED", zone_id=zone.id)

    return EventResult(event_id=event.event_id, status="PROCESSED", zone_id=zone.id,
                       zone_score=zone.zone_score, alert_outcome=outcome)
