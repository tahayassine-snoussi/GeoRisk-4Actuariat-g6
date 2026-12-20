"""Consommateur claim.settled : ACK, DLQ (REJECT) ou nouvel essai (RETRY) selon le message."""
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
