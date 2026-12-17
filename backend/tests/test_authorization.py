import pytest

from .conftest import submit

ADMIN_ONLY = [
    ("get", "/api/admin/complaints"),
    ("get", "/api/admin/stats"),
    ("patch", "/api/complaints/CS-1/status"),
]
CITIZEN_ONLY = [
    ("get", "/api/complaints/mine"),
    ("get", "/api/complaints/nearby?lat=1&lng=1"),
    ("post", "/api/complaints"),
]
LOGIN_ONLY = [("get", "/api/complaints/CS-1"), ("get", "/api/auth/me"), ("put", "/api/complaints/CS-1/image"), ("get", "/api/uploads/" + "a" * 32 + ".png")]


@pytest.mark.parametrize("method,path", ADMIN_ONLY + CITIZEN_ONLY + LOGIN_ONLY)
def test_signed_out_gets_401(client, method, path):
    assert getattr(client, method)(path).status_code == 401


@pytest.mark.parametrize("method,path", ADMIN_ONLY)
def test_citizen_cannot_use_admin_endpoints(citizen, method, path):
    r = getattr(citizen, method)(path, json={"status": "resolved"}) if method == "patch" else getattr(citizen, method)(path)
    assert r.status_code == 403 and r.get_json()["error"]["code"] == "forbidden"


@pytest.mark.parametrize("method,path", CITIZEN_ONLY)
def test_admin_cannot_use_citizen_endpoints(admin, method, path):
    assert getattr(admin, method)(path).status_code == 403


def test_admin_can_use_admin_endpoints(admin):
    assert admin.get("/api/admin/complaints").status_code == 200
    assert admin.get("/api/admin/stats").status_code == 200


def test_citizen_cannot_change_status_even_of_own_complaint(citizen):
    cid = submit(citizen).get_json()["data"]["id"]
    r = citizen.patch(f"/api/complaints/{cid}/status", json={"status": "resolved"})
    assert r.status_code == 403
    assert citizen.get(f"/api/complaints/{cid}").get_json()["data"]["status"] == "pending"
