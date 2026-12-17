from sqlalchemy import text

from app.extensions import db

from .conftest import PASSWORD, create_user

VALID = {"name": "Priya Nair", "email": "Priya@Example.com", "password": PASSWORD}


def test_register_creates_citizen_and_signs_in(client, app):
    r = client.post("/api/auth/register", json=VALID)
    assert r.status_code == 201
    user = r.get_json()["data"]
    assert user["email"] == "priya@example.com" and user["role"] == "citizen"  # email normalised
    assert "password" not in user and "password_hash" not in user and "passwordHash" not in user
    assert client.get("/api/auth/me").get_json()["data"]["email"] == "priya@example.com"  # session cookie works


def test_password_is_hashed_never_plain_text(client, app):
    client.post("/api/auth/register", json=VALID)
    with app.app_context():
        stored = db.session.execute(text("SELECT password_hash FROM users")).scalar()
    assert stored != PASSWORD and PASSWORD not in stored
    assert stored.startswith(("scrypt:", "pbkdf2:"))
    other = create_user(app, "second@example.com")
    with app.app_context():
        hashes = [row[0] for row in db.session.execute(text("SELECT password_hash FROM users"))]
    assert len(set(hashes)) == 2  # per-user salt: same password, different hashes


def test_client_cannot_choose_their_role(client):
    r = client.post("/api/auth/register", json={**VALID, "role": "admin"})
    assert r.status_code == 201 and r.get_json()["data"]["role"] == "citizen"
    assert client.get("/api/admin/stats").status_code == 403


def test_duplicate_email_is_409_case_insensitive(client):
    assert client.post("/api/auth/register", json=VALID).status_code == 201
    r = client.post("/api/auth/register", json={**VALID, "email": "PRIYA@example.COM"})
    assert r.status_code == 409 and r.get_json()["error"]["code"] == "email_taken"


def test_register_validation_errors_are_per_field(client):
    r = client.post("/api/auth/register", json={"name": "P", "email": "not-an-email", "password": "short"})
    assert r.status_code == 422
    fields = r.get_json()["error"]["fields"]
    assert set(fields) == {"name", "email", "password"}


def test_weak_passwords_rejected(client):
    for bad in ["12345678", "abcdefgh", "a1", "x" * 129 + "1"]:
        r = client.post("/api/auth/register", json={**VALID, "password": bad})
        assert r.status_code == 422 and "password" in r.get_json()["error"]["fields"], bad


def test_register_rejects_non_string_types(client):
    r = client.post("/api/auth/register", json={"name": ["x"], "email": 5, "password": {"a": 1}})
    assert r.status_code == 422


def test_login_success_and_wrong_password_are_distinguishable_only_by_status(client, app):
    create_user(app, "a@example.com")
    ok = client.post("/api/auth/login", json={"email": "A@example.com", "password": PASSWORD})
    assert ok.status_code == 200 and ok.get_json()["data"]["role"] == "citizen"
    wrong = client.post("/api/auth/login", json={"email": "a@example.com", "password": "Wrong-pass1"})
    unknown = client.post("/api/auth/login", json={"email": "nobody@example.com", "password": PASSWORD})
    assert wrong.status_code == unknown.status_code == 401
    assert wrong.get_json()["error"] == unknown.get_json()["error"]  # no account enumeration


def test_login_requires_both_fields(client):
    assert client.post("/api/auth/login", json={"email": "a@example.com"}).status_code == 422


def test_sql_injection_attempt_in_login_is_just_a_failed_login(client):
    r = client.post("/api/auth/login", json={"email": "' OR '1'='1' --", "password": "x' OR '1'='1"})
    assert r.status_code == 401


def test_logout_ends_the_session(citizen):
    assert citizen.get("/api/auth/me").status_code == 200
    r = citizen.post("/api/auth/logout")
    assert r.status_code == 200 and r.get_json()["data"]["loggedOut"] is True
    assert citizen.get("/api/auth/me").status_code == 401
    assert citizen.post("/api/auth/logout").status_code == 200  # idempotent


def test_me_requires_login(client):
    assert client.get("/api/auth/me").status_code == 401


def test_session_cookie_flags(client, app):
    r = client.post("/api/auth/register", json=VALID)
    cookie = r.headers["Set-Cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie and "civicsense_session" in cookie


def test_cookie_for_deleted_user_is_rejected(citizen, app):
    with app.app_context():
        db.session.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        db.session.execute(text("DELETE FROM users"))
        db.session.execute(text("SET FOREIGN_KEY_CHECKS=1"))
        db.session.commit()
    assert citizen.get("/api/auth/me").status_code == 401


def test_tampered_session_cookie_is_rejected(citizen):
    citizen.set_cookie("civicsense_session", "forged.value.here")
    assert citizen.get("/api/auth/me").status_code == 401
