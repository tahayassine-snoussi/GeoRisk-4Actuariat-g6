def _make_alert(client, zone="Z01"):
    client.post(f"/risk/simulate/{zone}?rain_mm=100")
    return client.post(f"/risk/evaluate/{zone}").json()["alert"]


def test_claim_settled_recomputes_score_and_confirms_alert(client):
    alert = _make_alert(client)
    before = client.get("/zones/Z01").json()

    r = client.post("/events/claim-settled", json={"event_id": "evt-1", "zone_id": "Z01", "amount": 200000})
    body = r.json()
    assert r.status_code == 200 and body["status"] == "PROCESSED"
    # 1 alerte confirmée -> +5 points (dossier : min(100, s0 + min(20, 5 x N)))
    assert body["alerts_confirmed"] == 1 and body["zone_score"] == before["zone_score"] + 5

    after = client.get("/zones/Z01").json()
    assert after["claims_paid_total"] == 200000
    assert after["past_flood_count"] == before["past_flood_count"]   # s0 statique inchangé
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


def test_claim_without_alert_keeps_score(client):
    before = client.get("/zones/Z05").json()["zone_score"]
    r = client.post("/events/claim-settled", json={"event_id": "e2", "zone_id": "Z05", "amount": 50000}).json()
    assert r["alerts_confirmed"] == 0 and r["status"] == "PROCESSED"
    assert r["zone_score"] == before          # aucune alerte confirmée : N inchangé


def _confirmed_alert(db_session, zone_id, days_ago):
    from datetime import timedelta
    from app.models import AlertLevel, HazardAlert, Outcome, utcnow
    start = utcnow() - timedelta(days=days_ago)
    db_session.add(HazardAlert(zone_id=zone_id, level=AlertLevel.RED, probability=0.9,
                               valid_from=start, valid_to=start + timedelta(hours=24),
                               outcome=Outcome.CONFIRMED))
    db_session.commit()


def test_bonus_is_capped_at_20(client, db_session):
    before = client.get("/zones/Z03").json()["zone_score"]
    for days in (10, 20, 30, 40, 50):            # 5 alertes confirmées -> +25, plafonné à +20
        _confirmed_alert(db_session, "Z03", days)
    r = client.post("/events/claim-settled", json={"event_id": "cap", "zone_id": "Z03", "amount": 1}).json()
    assert r["zone_score"] == min(100, before + 20)


def test_alerts_older_than_12_months_are_ignored(client, db_session):
    before = client.get("/zones/Z04").json()["zone_score"]
    _confirmed_alert(db_session, "Z04", 400)     # hors fenêtre de 12 mois
    _confirmed_alert(db_session, "Z04", 100)     # dans la fenêtre
    r = client.post("/events/claim-settled", json={"event_id": "win", "zone_id": "Z04", "amount": 1}).json()
    assert r["zone_score"] == before + 5


def test_demo_scores_are_unchanged(client):
    # Les scores de démo ne changent pas (MS3 et ses tests s'appuient dessus)
    scores = {z["id"]: z["zone_score"] for z in client.get("/zones").json()}
    assert scores["Z01"] == 64 and scores["Z02"] == 52
