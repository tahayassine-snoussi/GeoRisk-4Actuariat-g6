from datetime import timedelta

from app.models import HazardAlert, AlertLevel, Outcome, utcnow


def test_one_orange_evaluation_does_not_alert(client):
    r = client.post("/risk/simulate/Z01?rain_mm=100").json()
    assert r["level"] in ("ORANGE", "RED")
    assert r["previous_level"] == "GREEN"
    assert r["alert_created"] is False
    assert client.get("/alerts").json() == []


def test_two_consecutive_orange_create_one_alert(client):
    client.post("/risk/simulate/Z01?rain_mm=100")
    second = client.post("/risk/evaluate/Z01").json()
    assert second["alert_created"] is True
    alert = second["alert"]
    assert alert["outcome"] == "PENDING" and alert["level"] in ("ORANGE", "RED")

    third = client.post("/risk/evaluate/Z01").json()   # pas de doublon
    assert third["alert_created"] is False
    assert len(client.get("/alerts").json()) == 1


def test_green_in_between_resets_the_rule(client, db_session):
    from app.models import WeatherReading
    client.post("/risk/simulate/Z01?rain_mm=100")                       # ORANGE+
    db_session.query(WeatherReading).delete()                           # la pluie prévue disparaît
    db_session.commit()
    green = client.post("/risk/evaluate/Z01").json()
    assert green["level"] == "GREEN"
    r = client.post("/risk/simulate/Z01?rain_mm=100").json()            # ORANGE+ mais précédent GREEN
    assert r["alert_created"] is False


def test_low_rain_stays_green(client):
    r = client.post("/risk/simulate/Z10?rain_mm=5").json()
    assert r["level"] == "GREEN"
    assert r["readings_used"] == 1


def test_evaluate_all_zones(client):
    r = client.post("/risk/evaluate")
    assert r.status_code == 200 and len(r.json()) == 10


def test_readings_crud_and_defaults(client):
    r = client.post("/weather/readings", json={"zone_id": "Z01", "rain_mm": 12})
    assert r.status_code == 201 and r.json()["type"] == "FORECAST"
    assert client.post("/weather/readings", json={"zone_id": "Z99", "rain_mm": 1}).status_code == 404
    assert client.post("/weather/readings", json={"zone_id": "Z01", "rain_mm": -5}).status_code == 422
    listed = client.get("/weather/readings?zone_id=Z01&type=FORECAST").json()
    assert len(listed) == 1


def test_fetch_forecast_simulated(client):
    r = client.post("/weather/fetch/Z02?hours=6")
    assert r.status_code == 201
    assert len(r.json()) == 6 and all(x["source"] == "SIMULATED" for x in r.json())


def test_expired_alert_becomes_false_alarm(client, db_session):
    db_session.add(HazardAlert(zone_id="Z01", level=AlertLevel.ORANGE, probability=0.6,
                               valid_from=utcnow() - timedelta(hours=48),
                               valid_to=utcnow() - timedelta(hours=24)))
    db_session.commit()
    assert client.post("/alerts/close-expired").json() == {"closed": 1}
    alert = client.get("/alerts").json()[0]
    assert alert["outcome"] == "FALSE_ALARM"
    stats = client.get("/alerts/stats").json()
    assert stats["false_alarm"] == 1 and stats["precision"] == 0.0


def test_alert_404_and_manual_outcome(client):
    assert client.get("/alerts/nope").status_code == 404
    client.post("/risk/simulate/Z01?rain_mm=100")
    alert = client.post("/risk/evaluate/Z01").json()["alert"]
    r = client.patch(f"/alerts/{alert['id']}/outcome", json={"outcome": "CONFIRMED"})
    assert r.json()["outcome"] == "CONFIRMED"
