def test_seed_creates_10_zones(client):
    zones = client.get("/zones").json()
    assert [z["id"] for z in zones] == [f"Z{i:02d}" for i in range(1, 11)]
    assert all(0 <= z["zone_score"] <= 100 for z in zones)
    assert all(z["last_level"] == "GREEN" for z in zones)


def test_create_zone_auto_id_and_score(client):
    payload = {"name": "Kairouan", "center_lat": 35.67, "center_lon": 10.1,
               "altitude_m": 60, "river_distance_km": 2.0, "past_flood_count": 1}
    r = client.post("/zones", json=payload)
    assert r.status_code == 201
    assert r.json()["id"] == "Z11"
    assert r.json()["zone_score"] > 0


def test_create_zone_duplicate_id(client):
    payload = {"id": "Z01", "name": "X", "center_lat": 1, "center_lon": 1,
               "altitude_m": 1, "river_distance_km": 1}
    assert client.post("/zones", json=payload).status_code == 409


def test_create_zone_invalid_latitude(client):
    payload = {"name": "X", "center_lat": 200, "center_lon": 1, "altitude_m": 1, "river_distance_km": 1}
    assert client.post("/zones", json=payload).status_code == 422


def test_update_recomputes_score(client):
    before = client.get("/zones/Z10").json()
    payload = {"name": before["name"], "center_lat": before["center_lat"], "center_lon": before["center_lon"],
               "altitude_m": 2, "river_distance_km": 0.2, "past_flood_count": 5}
    after = client.put("/zones/Z10", json=payload).json()
    assert after["zone_score"] > before["zone_score"]


def test_get_score_for_pricing(client):
    r = client.get("/zones/Z01/score")
    assert r.status_code == 200
    assert r.json()["zone_id"] == "Z01" and isinstance(r.json()["score"], int)


def test_unknown_zone_404(client):
    assert client.get("/zones/Z99").status_code == 404
    assert client.delete("/zones/Z99").status_code == 404


def test_delete_zone(client):
    assert client.delete("/zones/Z10").status_code == 204
    assert client.get("/zones/Z10").status_code == 404
