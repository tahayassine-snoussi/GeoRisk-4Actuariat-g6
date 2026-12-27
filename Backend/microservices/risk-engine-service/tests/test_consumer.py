"""Consommateur claim.settled et claim.preclaim.dismissed : ACK, DLQ (REJECT) ou nouvel essai (RETRY) selon le message."""
import json
from datetime import timedelta

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import consumer, messaging
from app.database import Base
from app.models import AlertLevel, HazardAlert, Outcome, ProcessedEvent, Zone, utcnow
from app.services import events as events_service
from app.services.zones import seed_zones


@pytest.fixture()
def factory():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    with Session() as db:
        seed_zones(db)
    yield Session
    engine.dispose()


def _msg(**fields) -> bytes:
    body = {"eventId": "evt-1", "claimId": 12, "zoneId": "Z01", "alertId": None, "paidAmount": 18500.0}
    body.update(fields)
    return json.dumps(body).encode()


def _pending_alert(Session, zone_id="Z01"):
    with Session() as db:
        start = utcnow() - timedelta(hours=1)
        db.add(HazardAlert(zone_id=zone_id, level=AlertLevel.RED, probability=0.9, valid_from=start,
                           valid_to=start + timedelta(hours=24), outcome=Outcome.PENDING))
        db.commit()


def test_ms4_message_is_processed_and_score_published(factory, published):
    _pending_alert(factory)
    assert consumer.handle_claim_settled(_msg(), factory) == consumer.ACK
    with factory() as db:
        zone = db.get(Zone, "Z01")
        assert zone.zone_score == 69 and zone.claims_paid_total == 18500.0       # 64 + 5
        assert db.scalars(select(HazardAlert)).one().outcome == Outcome.CONFIRMED
    updates = [p for k, p in published if k == messaging.ZONE_UPDATED_KEY]
    assert updates and updates[0]["score"] == 69                                 # MS3 sera prévenu


def test_same_event_twice_is_acked_once_processed(factory):
    assert consumer.handle_claim_settled(_msg(), factory) == consumer.ACK
    assert consumer.handle_claim_settled(_msg(), factory) == consumer.ACK         # pas de DLQ
    with factory() as db:
        assert db.get(Zone, "Z01").claims_paid_total == 18500.0                  # compté une fois
        assert len(db.scalars(select(ProcessedEvent)).all()) == 1


@pytest.mark.parametrize("body", [
    b"pas du json",
    _msg(zoneId=None),
    _msg(paidAmount=-5),
    json.dumps({"claimId": 1}).encode(),
])
def test_unreadable_message_goes_to_dlq(factory, body):
    assert consumer.handle_claim_settled(body, factory) == consumer.REJECT


def test_unknown_zone_goes_to_dlq(factory):
    assert consumer.handle_claim_settled(_msg(zoneId="Z99"), factory) == consumer.REJECT


def test_database_down_is_retried(factory, monkeypatch):
    def down(db, event):
        raise OperationalError("SELECT 1", {}, Exception("connexion refusée"))
    monkeypatch.setattr(events_service, "process_claim_settled", down)
    assert consumer.handle_claim_settled(_msg(), factory) == consumer.RETRY


def test_unexpected_error_goes_to_dlq(factory, monkeypatch):
    def boom(db, event):
        raise RuntimeError("bug")
    monkeypatch.setattr(events_service, "process_claim_settled", boom)
    assert consumer.handle_claim_settled(_msg(), factory) == consumer.REJECT


def test_http_route_accepts_both_formats(client):
    old = client.post("/events/claim-settled", json={"event_id": "a", "zone_id": "Z02", "amount": 1})
    new = client.post("/events/claim-settled", json={"eventId": "b", "zoneId": "Z02", "paidAmount": 1,
                                                     "claimId": 3, "alertId": None})
    assert old.status_code == 200 and new.status_code == 200
    assert client.get("/zones/Z02").json()["claims_paid_total"] == 2


def test_consumer_disabled(monkeypatch, factory):
    from app.config import settings
    monkeypatch.setattr(settings, "rabbitmq_enabled", False)
    assert consumer.start(factory) is None


def _add_alert(Session, alert_id, hours_ago, zone_id="Z01", outcome=Outcome.PENDING):
    with Session() as db:
        start = utcnow() - timedelta(hours=hours_ago)
        db.add(HazardAlert(id=alert_id, zone_id=zone_id, level=AlertLevel.RED, probability=0.9,
                           valid_from=start, valid_to=start + timedelta(hours=24), outcome=outcome))
        db.commit()


@pytest.mark.parametrize("outcome", [Outcome.PENDING, Outcome.FALSE_ALARM])
def test_claim_paid_after_expiry_confirms_its_alert(factory, outcome):
    """Paiement 5 jours après l'alerte : elle est confirmée et le score monte."""
    _add_alert(factory, "OLD", hours_ago=120, outcome=outcome)
    assert consumer.handle_claim_settled(_msg(alertId="OLD"), factory) == consumer.ACK
    with factory() as db:
        assert db.get(HazardAlert, "OLD").outcome == Outcome.CONFIRMED
        assert db.get(Zone, "Z01").zone_score == 69


def test_only_the_alert_of_the_claim_is_confirmed(factory):
    _add_alert(factory, "OLD", hours_ago=120)
    _add_alert(factory, "NEW", hours_ago=1)
    consumer.handle_claim_settled(_msg(alertId="OLD"), factory)
    with factory() as db:
        assert db.get(HazardAlert, "NEW").outcome == Outcome.PENDING


def test_two_claims_of_one_alert_raise_the_score_once(factory):
    _add_alert(factory, "OLD", hours_ago=120)
    for event_id in ("e1", "e2"):
        consumer.handle_claim_settled(_msg(eventId=event_id, alertId="OLD"), factory)
    with factory() as db:
        assert db.get(Zone, "Z01").zone_score == 69


@pytest.mark.parametrize("alert_id", ["inconnue", "AUTRE"])
def test_unknown_alert_falls_back_to_pending_ones(factory, alert_id):
    _add_alert(factory, "AUTRE", hours_ago=1, zone_id="Z02")
    _add_alert(factory, "NEW", hours_ago=1)
    assert consumer.handle_claim_settled(_msg(alertId=alert_id), factory) == consumer.ACK
    with factory() as db:
        assert db.get(HazardAlert, "NEW").outcome == Outcome.CONFIRMED
        assert db.get(HazardAlert, "AUTRE").outcome == Outcome.PENDING


# ----------------------------- claim.preclaim.dismissed -----------------------------

def _dismissed(**fields) -> bytes:
    body = {"eventId": "dis-1", "claimId": 12, "zoneId": "Z01", "alertId": "A1"}
    body.update(fields)
    return json.dumps(body).encode()


def _alert(Session, hours_ago=1, outcome=Outcome.PENDING):
    with Session() as db:
        start = utcnow() - timedelta(hours=hours_ago)
        db.add(HazardAlert(id="A1", zone_id="Z01", level=AlertLevel.RED, probability=0.9, valid_from=start,
                           valid_to=start + timedelta(hours=24), outcome=outcome))
        db.commit()


def _outcome(Session):
    with Session() as db:
        return db.get(HazardAlert, "A1").outcome


def test_dismissed_active_alert_waits_for_its_expiry(factory, published):
    """Encore valable : elle reste PENDING, sinon l'évaluation suivante enverrait une nouvelle alerte."""
    from app.services import risk
    from app.models import ReadingSource, ReadingType
    _alert(factory)
    assert consumer.handle_preclaim_dismissed(_dismissed(), factory) == consumer.ACK
    assert _outcome(factory) == Outcome.PENDING
    with factory() as db:
        risk.add_reading(db, "Z01", ReadingType.FORECAST, ReadingSource.SIMULATED,
                         utcnow() + timedelta(hours=1), 120)
        zone = db.get(Zone, "Z01")
        risk.evaluate_zone(db, zone)
        assert risk.evaluate_zone(db, zone).alert_created is False
        assert zone.zone_score == 64
    assert published == []                                    # ni nouvelle alerte, ni nouveau score


def test_dismissed_expired_alert_is_a_false_alarm(factory):
    _alert(factory, hours_ago=30)
    assert consumer.handle_preclaim_dismissed(_dismissed(), factory) == consumer.ACK
    assert _outcome(factory) == Outcome.FALSE_ALARM


def test_neighbour_claim_still_confirms_after_a_dismissal(factory):
    _alert(factory)
    consumer.handle_preclaim_dismissed(_dismissed(), factory)
    assert consumer.handle_claim_settled(_msg(), factory) == consumer.ACK
    assert _outcome(factory) == Outcome.CONFIRMED


def test_dismissal_never_cancels_a_confirmed_alert(factory):
    _alert(factory, hours_ago=30, outcome=Outcome.CONFIRMED)
    assert consumer.handle_preclaim_dismissed(_dismissed(), factory) == consumer.ACK
    assert _outcome(factory) == Outcome.CONFIRMED


def test_dismissed_twice_is_processed_once(factory):
    _alert(factory)
    assert consumer.handle_preclaim_dismissed(_dismissed(), factory) == consumer.ACK
    assert consumer.handle_preclaim_dismissed(_dismissed(), factory) == consumer.ACK
    with factory() as db:
        assert len(db.scalars(select(ProcessedEvent)).all()) == 1


@pytest.mark.parametrize("alert_id", [None, "inconnue"])
def test_dismissed_without_known_alert_is_acked(factory, alert_id):
    assert consumer.handle_preclaim_dismissed(_dismissed(alertId=alert_id), factory) == consumer.ACK


@pytest.mark.parametrize("body", [b"pas du json", _dismissed(zoneId=None), _dismissed(zoneId="Z99")])
def test_bad_dismissed_message_goes_to_dlq(factory, body):
    assert consumer.handle_preclaim_dismissed(body, factory) == consumer.REJECT


def test_dismissed_http_route(client):
    response = client.post("/events/preclaim-dismissed",
                           json={"eventId": "d", "claimId": 3, "zoneId": "Z02", "alertId": None})
    assert response.status_code == 200 and response.json()["status"] == "PROCESSED"


# ----------------------------- pluie qui continue après le paiement -----------------------------

def _rain_and_evaluate(Session, mm=120, times=2):
    from app.models import ReadingSource, ReadingType
    from app.services import risk
    with Session() as db:
        risk.add_reading(db, "Z01", ReadingType.FORECAST, ReadingSource.SIMULATED,
                         utcnow() + timedelta(hours=1), mm)
        zone = db.get(Zone, "Z01")
        return [risk.evaluate_zone(db, zone).alert_created for _ in range(times)]


def _alert_messages(published):
    return [payload for key, payload in published if key == "hazard.alert.issued"]


def test_no_second_alert_after_payment_while_rain_continues(factory, published):
    """Même inondation : pas de seconde alerte, donc pas de second pré-sinistre."""
    _alert(factory)
    assert consumer.handle_claim_settled(_msg(alertId="A1"), factory) == consumer.ACK
    assert _rain_and_evaluate(factory, times=3) == [False, False, False]
    assert _alert_messages(published) == []
    assert _outcome(factory) == Outcome.CONFIRMED
    with factory() as db:
        assert len(db.scalars(select(HazardAlert)).all()) == 1


def test_new_flood_after_a_confirmed_alert_has_expired_creates_an_alert(factory, published):
    _alert(factory, hours_ago=30, outcome=Outcome.CONFIRMED)
    assert _rain_and_evaluate(factory) == [False, True]
    assert len(_alert_messages(published)) == 1


def test_confirmed_orange_alert_becoming_red_is_still_published(factory, published):
    """ORANGE n'ouvre pas de pré-sinistre : le passage en RED doit prévenir MS2 et MS4, avec le même alertId."""
    with factory() as db:
        start = utcnow() - timedelta(hours=1)
        db.add(HazardAlert(id="A1", zone_id="Z01", level=AlertLevel.ORANGE, probability=0.6, valid_from=start,
                           valid_to=start + timedelta(hours=24), outcome=Outcome.CONFIRMED))
        db.commit()
    assert _rain_and_evaluate(factory) == [False, False]
    assert [m["alertId"] for m in _alert_messages(published)] == ["A1"]
