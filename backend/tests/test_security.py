import pytest

from app.extensions import limiter

from .conftest import PASSWORD, create_user, submit


def test_state_changing_requests_need_the_csrf_header(app):
    bare = app.test_client()  # no X-Requested-With
    for method, path in (("post", "/api/auth/login"), ("post", "/api/auth/register"), ("post", "/api/auth/logout"), ("post", "/api/complaints"), ("patch", "/api/complaints/CS-1/status"), ("put", "/api/complaints/CS-1/image")):
        r = getattr(bare, method)(path, json={})
        assert r.status_code == 403 and r.get_json()["error"]["code"] == "csrf_failed", path
    assert bare.get("/api/health").status_code == 200  # reads are unaffected


def test_cors_allows_only_configured_origins_with_credentials(client):
    allowed = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert allowed.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"
    assert allowed.headers["Access-Control-Allow-Credentials"] == "true"
    denied = client.get("/api/health", headers={"Origin": "http://evil.example"})
    assert "Access-Control-Allow-Origin" not in denied.headers
    assert client.get("/api/health", headers={"Origin": "null"}).headers.get("Access-Control-Allow-Origin") is None


def test_cors_preflight(client):
    ok = client.options("/api/complaints", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "x-requested-with,content-type"})
    assert ok.status_code in (200, 204) and ok.headers["Access-Control-Allow-Origin"] == "http://localhost:5173"
    assert "x-requested-with" in ok.headers["Access-Control-Allow-Headers"].lower()
    bad = client.options("/api/complaints", headers={"Origin": "http://evil.example", "Access-Control-Request-Method": "POST"})
    assert "Access-Control-Allow-Origin" not in bad.headers


def test_wildcard_cors_origin_is_refused_at_startup(monkeypatch):
    from app import create_app
    from app.config import ConfigError

    monkeypatch.setenv("CORS_ORIGINS", "*")
    with pytest.raises(ConfigError):
        create_app()


def test_missing_or_short_secret_key_is_refused_at_startup(monkeypatch):
    from app import create_app
    from app.config import ConfigError

    monkeypatch.setenv("SECRET_KEY", "too-short")
    with pytest.raises(ConfigError):
        create_app()
    monkeypatch.delenv("SECRET_KEY")
    monkeypatch.setattr("app.config.load_dotenv", lambda *a, **k: None)
    with pytest.raises(ConfigError):
        create_app()


def test_security_headers_present(client):
    r = client.get("/api/health")
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["X-Frame-Options"] == "DENY"
    assert r.headers["Cache-Control"] == "no-store"


def test_responses_never_contain_password_material(citizen, admin):
    for client in (citizen, admin):
        for path in ("/api/auth/me",):
            text = client.get(path).get_data(as_text=True).lower()
            assert "password" not in text and "scrypt" not in text


def test_login_is_rate_limited(client, app, monkeypatch):
    create_user(app, "rl@example.com")
    monkeypatch.setattr(limiter, "enabled", True)
    limiter.reset()
    try:
        codes = [client.post("/api/auth/login", json={"email": "rl@example.com", "password": "Wrong-pass1"}).status_code for _ in range(12)]
    finally:
        limiter.reset()
        limiter.enabled = False
    assert codes[:10] == [401] * 10 and codes[10:] == [429, 429]


def test_rate_limit_response_is_json(client, monkeypatch):
    monkeypatch.setattr(limiter, "enabled", True)
    limiter.reset()
    try:
        last = None
        for _ in range(11):
            last = client.post("/api/auth/login", json={"email": "x@example.com", "password": "Wrong-pass1"})
    finally:
        limiter.reset()
        limiter.enabled = False
    assert last.status_code == 429 and last.get_json()["error"]["code"] == "too_many_requests" and "Retry-After" in last.headers


def test_unexpected_errors_are_hidden_from_clients(client, app, monkeypatch):
    def boom(*a, **k):
        raise RuntimeError("secret internal detail: db password hunter2")

    monkeypatch.setattr("app.routes.public.public_impact", boom)
    app.config["PROPAGATE_EXCEPTIONS"] = False
    r = client.get("/api/public/impact")
    assert r.status_code == 500 and "hunter2" not in r.get_data(as_text=True)
    assert r.get_json()["error"]["code"] == "internal_server_error"
