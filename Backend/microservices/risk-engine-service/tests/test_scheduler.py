"""Évaluation périodique : même résultat que POST /risk/evaluate, robuste aux erreurs."""
import asyncio
from datetime import timedelta

import pytest
from sqlalchemy import create_engine, select
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app import scheduler
from app.config import settings
from app.database import Base
from app.models import (AlertLevel, HazardAlert, Outcome, ReadingSource, ReadingType,
                        WeatherReading, utcnow)
from app.services import risk as risk_service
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


def _forecast(Session, zone_id, rain_mm):
    with Session() as db:
        db.add(WeatherReading(zone_id=zone_id, type=ReadingType.FORECAST, source=ReadingSource.SIMULATED,
                              at=utcnow() + timedelta(hours=1), rain_mm=rain_mm))
        db.commit()


def test_cycle_evaluates_every_zone(factory):
    result = scheduler.run_evaluation_cycle(factory, 24)
    assert result == {"zones_evaluated": 10, "alerts_created": [], "errors": {}, "weather_fetched": []}


def test_two_cycles_with_heavy_rain_create_an_alert(factory):
    _forecast(factory, "Z01", 100)
    first = scheduler.run_evaluation_cycle(factory, 24)
    second = scheduler.run_evaluation_cycle(factory, 24)
    assert first["alerts_created"] == []           # 1re évaluation ORANGE : pas encore d'alerte
    assert second["alerts_created"] == ["Z01"]     # 2e consécutive : alerte (règle du dossier)
    with factory() as db:
        assert len(db.scalars(select(HazardAlert)).all()) == 1


def test_error_on_one_zone_does_not_stop_the_cycle(factory, monkeypatch):
    real = risk_service.evaluate_zone

    def flaky(db, zone, *args, **kwargs):
        if zone.id == "Z03":
            raise RuntimeError("panne simulée")
        return real(db, zone, *args, **kwargs)

    monkeypatch.setattr(risk_service, "evaluate_zone", flaky)
    result = scheduler.run_evaluation_cycle(factory, 24)
    assert result["zones_evaluated"] == 9 and list(result["errors"]) == ["Z03"]


def test_cycle_closes_expired_alerts(factory):
    with factory() as db:
        start = utcnow() - timedelta(hours=48)
        db.add(HazardAlert(zone_id="Z02", level=AlertLevel.ORANGE, probability=0.6,
                           valid_from=start, valid_to=start + timedelta(hours=24),
                           outcome=Outcome.PENDING))
        db.commit()
    scheduler.run_evaluation_cycle(factory, 24)
    with factory() as db:
        assert db.scalars(select(HazardAlert)).one().outcome == Outcome.FALSE_ALARM


def test_disabled_scheduler_does_not_start(factory, monkeypatch):
    monkeypatch.setattr(settings, "risk_scheduler_enabled", False)
    assert scheduler.start(factory) is None


def test_loop_runs_and_reports_state(factory, monkeypatch):
    monkeypatch.setattr(settings, "risk_scheduler_enabled", True)
    monkeypatch.setattr(settings, "risk_evaluation_interval_seconds", 0.05)

    async def scenario():
        task = scheduler.start(factory)
        await asyncio.sleep(0.4)
        await scheduler.stop(task)

    asyncio.run(scenario())
    assert scheduler.state["enabled"] is True
    assert scheduler.state["last_result"]["zones_evaluated"] == 10
    assert scheduler.state["last_run_at"] is not None


def test_status_route(client):
    body = client.get("/risk/scheduler").json()
    assert {"enabled", "interval_seconds", "last_run_at", "next_run_at", "last_result"} <= body.keys()
