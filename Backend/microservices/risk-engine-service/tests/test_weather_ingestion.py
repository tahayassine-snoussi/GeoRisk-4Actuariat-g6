"""Ingestion météo réelle (sans appeler l'API) et route POST /api/weather-simulations."""
from datetime import timedelta

import pytest
from sqlalchemy import select

from app import scheduler
from app.clients import weather as weather_client
from app.config import settings
from app.models import ReadingSource, ReadingType, WeatherReading, Zone, utcnow
from app.services import weather as weather_service


def _fake_real(rain_per_hour):
    def fake(lat, lon, hours=24):
        start = utcnow().replace(minute=0, second=0, microsecond=0)
        return ReadingSource.REAL, [(start + timedelta(hours=h), rain_per_hour) for h in range(hours)]
    return fake


def _forecasts(db, zone_id, source=None):
    q = select(WeatherReading).where(WeatherReading.zone_id == zone_id,
                                     WeatherReading.type == ReadingType.FORECAST)
    if source:
        q = q.where(WeatherReading.source == source)
    return db.scalars(q).all()


def test_real_forecast_replaces_instead_of_adding(db_session, monkeypatch):
    zone = db_session.get(Zone, "Z01")
    monkeypatch.setattr(weather_client, "fetch_forecast", _fake_real(1.0))
    weather_service.refresh_forecast(db_session, zone)
    weather_service.refresh_forecast(db_session, zone)            # 2e récupération
    real = _forecasts(db_session, "Z01", ReadingSource.REAL)
    assert len(real) == 24 and sum(r.rain_mm for r in real) == 24.0   # pas 48 : pas de double comptage


def test_real_forecast_keeps_simulated_demo_rain(client, db_session, monkeypatch):
    client.post("/risk/simulate/Z01?rain_mm=120")                 # pluie de démo
    monkeypatch.setattr(weather_client, "fetch_forecast", _fake_real(0.0))
    weather_service.refresh_forecast(db_session, db_session.get(Zone, "Z01"))
    sim = _forecasts(db_session, "Z01", ReadingSource.SIMULATED)
    assert len(sim) == 1 and sim[0].rain_mm == 120


def test_api_down_records_nothing_in_scheduled_mode(db_session, monkeypatch):
    monkeypatch.setattr(weather_client, "fetch_forecast",
                        lambda lat, lon, hours=24: (ReadingSource.SIMULATED, [(utcnow(), 5.0)]))
    source, readings = weather_service.refresh_forecast(db_session, db_session.get(Zone, "Z02"),
                                                        allow_simulated=False)
    assert source is None and readings == [] and _forecasts(db_session, "Z02") == []


@pytest.fixture()
def factory():
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool
    from app.database import Base
    from app.services.zones import seed_zones
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(bind=engine, autoflush=False, autocommit=False)
    with Session() as db:
        seed_zones(db)
    yield Session
    engine.dispose()


def test_cycle_with_weather_api_fetches_every_zone(factory, monkeypatch):
    monkeypatch.setattr(settings, "weather_api_url", "https://api.open-meteo.com/v1/forecast")
    monkeypatch.setattr(settings, "risk_fetch_weather", True)
    monkeypatch.setattr(weather_client, "fetch_forecast", _fake_real(0.5))   # 12 mm / 24 h
    result = scheduler.run_evaluation_cycle(factory, 24)
    assert len(result["weather_fetched"]) == 10 and result["zones_evaluated"] == 10


def test_cycle_without_weather_api_fetches_nothing(factory, monkeypatch):
    monkeypatch.setattr(settings, "weather_api_url", "")
    called = []
    monkeypatch.setattr(weather_client, "fetch_forecast", lambda *a, **k: called.append(1))
    assert scheduler.run_evaluation_cycle(factory, 24)["weather_fetched"] == [] and called == []


def test_weather_api_failure_does_not_stop_the_cycle(factory, monkeypatch):
    monkeypatch.setattr(settings, "weather_api_url", "https://api.open-meteo.com/v1/forecast")
    def boom(*a, **k):
        raise RuntimeError("API en panne")
    monkeypatch.setattr(weather_service, "refresh_forecast", boom)
    result = scheduler.run_evaluation_cycle(factory, 24)
    assert result["zones_evaluated"] == 10 and result["errors"] == {}


# --- POST /api/weather-simulations (dossier) ---

def test_weather_simulation_201(client):
    r = client.post("/api/weather-simulations", json={"zoneId": "Z01", "rainMm": 120})
    assert r.status_code == 201
    body = r.json()
    assert body["zone_id"] == "Z01" and body["level"] == "RED" and body["alert_created"] is False


@pytest.mark.parametrize("payload", [{"zoneId": "Z01"}, {"zoneId": "Z01", "rainMm": -1},
                                     {"rainMm": 10}, {"zoneId": "Z01", "rainMm": 10, "hoursAhead": 99}])
def test_weather_simulation_400(client, payload):
    r = client.post("/api/weather-simulations", json=payload)
    assert r.status_code == 400 and r.json()["detail"]


def test_weather_simulation_404(client):
    assert client.post("/api/weather-simulations", json={"zoneId": "Z99", "rainMm": 10}).status_code == 404
