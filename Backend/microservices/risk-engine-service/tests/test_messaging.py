"""risk.zone.updated : publié après chaque changement de score, jamais sinon."""
from datetime import timedelta

from app import messaging
from app.config import settings
from app.models import AlertLevel, HazardAlert, Outcome, utcnow

ZONE_BODY = {"name": "Zone test", "center_lat": 36.8, "center_lon": 10.18,
             "altitude_m": 10, "river_distance_km": 1.5, "past_flood_count": 3}


def _zone_updated(published):
    return [p for key, p in published if key == messaging.ZONE_UPDATED_KEY]


def test_claim_settled_with_alert_publishes_new_score(client, db_session, published):
    start = utcnow() - timedelta(hours=1)
    db_session.add(HazardAlert(zone_id="Z01", level=AlertLevel.RED, probability=0.9,
                               valid_from=start, valid_to=start + timedelta(hours=24),
                               outcome=Outcome.PENDING))
    db_session.commit()
    client.post("/events/claim-settled", json={"event_id": "m1", "zone_id": "Z01", "amount": 1000})

    events = _zone_updated(published)
    assert len(events) == 1
    e = events[0]
    assert e["zoneId"] == "Z01" and e["score"] == 69 and e["previousScore"] == 64
    assert e["eventId"] and e["occurredAt"]


def test_claim_settled_without_alert_publishes_nothing(client, published):
    client.post("/events/claim-settled", json={"event_id": "m2", "zone_id": "Z02", "amount": 1000})
    assert _zone_updated(published) == []          # score inchangé : rien à publier


def test_duplicate_event_publishes_once(client, db_session, published):
    start = utcnow() - timedelta(hours=1)
    db_session.add(HazardAlert(zone_id="Z03", level=AlertLevel.ORANGE, probability=0.6,
                               valid_from=start, valid_to=start + timedelta(hours=24),
                               outcome=Outcome.PENDING))
    db_session.commit()
    payload = {"event_id": "dup", "zone_id": "Z03", "amount": 1}
    client.post("/events/claim-settled", json=payload)
    client.post("/events/claim-settled", json=payload)
    assert len(_zone_updated(published)) == 1


def test_create_zone_publishes(client, published):
    z = client.post("/zones", json=ZONE_BODY).json()
    events = _zone_updated(published)
    assert len(events) == 1 and events[0]["zoneId"] == z["id"]
    assert events[0]["score"] == z["zone_score"] and events[0]["previousScore"] is None


def test_update_zone_publishes_only_when_score_changes(client, published):
    z01 = client.get("/zones/Z01").json()
    same = {k: z01[k] for k in ZONE_BODY} | {"name": "Tunis Centre (renommée)"}
    client.put("/zones/Z01", json=same)                       # seul le nom change
    assert _zone_updated(published) == []

    client.put("/zones/Z01", json=same | {"altitude_m": 200})  # zone plus haute : score plus bas
    events = _zone_updated(published)
    assert len(events) == 1 and events[0]["score"] < events[0]["previousScore"] == 64


def test_publish_failure_does_not_break_the_request(client, monkeypatch):
    # RabbitMQ injoignable : _publish réel avec un port fermé, la requête répond quand même
    monkeypatch.undo()
    monkeypatch.setattr(settings, "rabbitmq_port", 1)
    assert messaging.publish_zone_updated("Z01", 70, 64) is False


# --- hazard.alert.issued (MS5 -> MS2, MS4) ---

def _hazard(published):
    return [p for key, p in published if key == messaging.HAZARD_ALERT_ISSUED_KEY]


def test_alert_creation_publishes_hazard_alert_issued(client, published):
    client.post("/risk/simulate/Z01?rain_mm=100")          # 1re évaluation ORANGE+ : pas d'alerte
    assert _hazard(published) == []
    second = client.post("/risk/evaluate/Z01").json()      # 2e consécutive : alerte
    events = _hazard(published)
    assert len(events) == 1
    e = events[0]
    assert e["alertId"] == second["alert"]["id"] and e["zoneId"] == "Z01" and e["hazard"] == "FLOOD"
    assert e["level"] == second["alert"]["level"] and 0 < e["probability"] <= 1
    assert e["eventId"] and "+" not in e["validFrom"] and e["validTo"] > e["validFrom"]   # UTC sans fuseau


def test_active_alert_is_not_published_again(client, published):
    client.post("/risk/simulate/Z01?rain_mm=100")
    client.post("/risk/evaluate/Z01")
    client.post("/risk/evaluate/Z01")                      # alerte déjà active, même niveau
    assert len(_hazard(published)) == 1


def test_orange_to_red_publishes_again_with_same_alert_id(client, published):
    client.post("/risk/simulate/Z01?rain_mm=70")           # Z01 (score 64) : probabilité 0,57 -> ORANGE
    client.post("/risk/evaluate/Z01")                      # alerte ORANGE
    client.post("/risk/simulate/Z01?rain_mm=50")           # 120 mm : probabilité 0,98 -> RED
    events = _hazard(published)
    assert [e["level"] for e in events] == ["ORANGE", "RED"]
    assert events[0]["alertId"] == events[1]["alertId"]
    assert events[0]["eventId"] != events[1]["eventId"]


def test_no_alert_no_hazard_message(client, published):
    client.post("/risk/evaluate")                          # aucune pluie prévue
    assert _hazard(published) == []
