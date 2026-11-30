def _make_alert(client, zone="Z01"):
    client.post(f"/risk/simulate/{zone}?rain_mm=100")
    return client.post(f"/risk/evaluate/{zone}").json()["alert"]


def test_claim_settled_recomputes_score_and_confirms_alert(client):
    alert = _make_alert(client)
    before = client.get("/zones/Z01").json()

    r = client.post("/events/claim-settled", json={"event_id": "evt-1", "zone_id": "Z01", "amount": 200000})
    body = r.json()
    assert r.status_code == 200 and body["status"] == "PROCESSED"
    assert body["alerts_confirmed"] == 1 and body["zone_score"] > before["zone_score"]

    after = client.get("/zones/Z01").json()
    assert after["claims_paid_total"] == 200000
    assert after["past_flood_count"] == before["past_flood_count"] + 1
    assert client.get(f"/alerts/{alert['id']}").json()["outcome"] == "CONFIRMED"


def test_claim_settled_is_idempotent(client):
    payload = {"event_id": "evt-dup", "zone_id": "Z02", "amount": 1000}
    first = client.post("/events/claim-settled", json=payload).json()
    second = client.post("/events/claim-settled", json=payload).json()
    assert first["status"] == "PROCESSED" and second["status"] == "ALREADY_PROCESSED"
    assert client.get("/zones/Z02").json()["claims_paid_total"] == 1000   # compté une seule fois


def test_claim_settled_unknown_zone(client):
    r = client.post("/events/claim-settled", json={"event_id": "e", "zone_id": "Z99", "amount": 1})
    assert r.status_code == 404


def test_claim_without_alert_still_updates_score(client):
    r = client.post("/events/claim-settled", json={"event_id": "e2", "zone_id": "Z05", "amount": 50000}).json()
    assert r["alerts_confirmed"] == 0 and r["status"] == "PROCESSED"
