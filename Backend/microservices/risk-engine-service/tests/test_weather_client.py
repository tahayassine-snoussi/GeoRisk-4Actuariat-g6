from datetime import timedelta

from app.clients import weather
from app.config import settings
from app.models import ReadingSource, utcnow


def test_real_api_parsing(monkeypatch):
    now = utcnow().replace(minute=0, second=0, microsecond=0)
    payload = {"hourly": {"time": [(now + timedelta(hours=h)).strftime("%Y-%m-%dT%H:%M") for h in (1, 2, 30)],
                          "precipitation": [2.5, None, 9.0]}}

    class FakeResponse:
        def raise_for_status(self): pass
        def json(self): return payload

    monkeypatch.setattr(settings, "weather_api_url", "http://fake")
    monkeypatch.setattr(weather.httpx, "get", lambda *a, **k: FakeResponse())
    source, points = weather.fetch_forecast(36.8, 10.1, 24)
    assert source == ReadingSource.REAL
    assert [p[1] for p in points] == [2.5, 0.0]     # le point à +30 h est hors horizon


def test_falls_back_to_simulated_on_error(monkeypatch):
    def boom(*a, **k): raise RuntimeError("réseau")
    monkeypatch.setattr(settings, "weather_api_url", "http://fake")
    monkeypatch.setattr(weather.httpx, "get", boom)
    source, points = weather.fetch_forecast(36.8, 10.1, 4)
    assert source == ReadingSource.SIMULATED and len(points) == 4
