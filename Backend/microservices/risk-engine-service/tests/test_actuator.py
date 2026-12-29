def test_health_and_actuator_health(client):
    assert client.get("/health").json() == {"status": "UP"}
    r = client.get("/actuator/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "UP"
    assert {"db", "diskSpace", "ping"} <= set(body["components"])


def test_actuator_health_down_when_db_fails(client, db_session, monkeypatch):
    def boom(*args, **kwargs):
        raise RuntimeError("db down")
    monkeypatch.setattr(db_session, "execute", boom)
    r = client.get("/actuator/health")
    assert r.status_code == 503 and r.json()["components"]["db"]["status"] == "DOWN"


def test_actuator_index_and_info(client):
    assert set(client.get("/actuator").json()["_links"]) == {"health", "info", "metrics"}
    assert client.get("/actuator/info").json()["app"]["name"] == "risk-engine-service"


def test_actuator_metrics(client):
    client.get("/zones")
    assert "http.server.requests" in client.get("/actuator/metrics").json()["names"]
    assert client.get("/actuator/metrics/http.server.requests").json()["measurements"][0]["value"] >= 1
    assert client.get("/actuator/metrics/risk.zones.count").json()["measurements"][0]["value"] == 10
    assert client.get("/actuator/metrics/process.uptime").status_code == 200
    assert client.get("/actuator/metrics/inconnue").status_code == 404


def test_actuator_prometheus(client):
    client.get("/actuator/info")
    r = client.get("/actuator/prometheus")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/plain")
    assert 'http_server_requests_seconds_count{method="GET",status="200",uri="/actuator/info"}' in r.text
    assert "risk_zones_count 10" in r.text
