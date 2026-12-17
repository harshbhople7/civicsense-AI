from .conftest import submit


def test_health_ok_with_real_database(client):
    r = client.get("/api/health")
    assert r.status_code == 200
    body = r.get_json()
    assert body["success"] is True
    assert body["data"]["database"]["connected"] is True
    assert body["data"]["database"]["server_version"].startswith("8.")


def test_success_envelope_shape(client):
    body = client.get("/api/public/impact").get_json()
    assert set(body) == {"success", "data"} and body["success"] is True


def test_error_envelope_for_unknown_route(client):
    r = client.get("/api/does-not-exist")
    assert r.status_code == 404
    body = r.get_json()
    assert body["success"] is False and body["error"]["code"] == "not_found" and body["error"]["message"]


def test_error_envelope_for_wrong_method(client):
    r = client.put("/api/health")
    assert r.status_code == 405 and r.get_json()["success"] is False
    assert "GET" in r.headers["Allow"]


def test_envelope_on_every_error_status(client, citizen, admin):
    samples = [
        client.get("/api/auth/me"),                                  # 401
        citizen.get("/api/admin/stats"),                             # 403
        admin.get("/api/complaints/CS-999999"),                      # 404
        client.post("/api/auth/login", data="x"),                    # 415
        client.post("/api/auth/login", data="{bad", content_type="application/json"),  # 400
        client.post("/api/auth/register", json={}),                  # 422
    ]
    for r in samples:
        body = r.get_json()
        assert body["success"] is False and {"code", "message"} <= set(body["error"]), r.status_code
    assert [r.status_code for r in samples] == [401, 403, 404, 415, 400, 422]


def test_invalid_complaint_id_is_404_not_500(admin):
    assert admin.get("/api/complaints/abc").status_code == 404
    assert admin.get("/api/complaints/1;DROP TABLE users").status_code == 404
