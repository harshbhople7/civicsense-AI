"""Test fixtures. Tests run against a REAL MySQL database (never your development data)."""
import io
import os
import shutil

TEST_DB = os.environ.get("TEST_DB_NAME", "civicsense_test")
if not TEST_DB.endswith("_test"):
    raise SystemExit(f"Refusing to run tests against '{TEST_DB}': the database name must end with '_test'.")
os.environ["DB_NAME"] = TEST_DB  # set before the app reads its config (real env wins over .env)

import pytest  # noqa: E402
from PIL import Image  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app import create_app  # noqa: E402
from app.extensions import db, limiter  # noqa: E402
from app.models import User  # noqa: E402
from app.security import hash_password  # noqa: E402

CSRF = {"X-Requested-With": "pytest"}
PASSWORD = "Sup3rSecret!"


@pytest.fixture(scope="session")
def app(tmp_path_factory):
    upload_dir = str(tmp_path_factory.mktemp("uploads"))
    application = create_app({"TESTING": True, "UPLOAD_DIR": upload_dir})
    limiter.enabled = False  # limiter is initialised normally; individual tests switch it on to test limits
    assert application.config["SQLALCHEMY_DATABASE_URI"].rsplit("/", 1)[1].split("?")[0] == TEST_DB
    with application.app_context():
        db.drop_all()
        db.create_all()
    yield application
    with application.app_context():
        db.drop_all()


@pytest.fixture(autouse=True)
def clean_state(app):
    with app.app_context():
        db.session.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        for table in reversed(db.metadata.sorted_tables):
            db.session.execute(text(f"DELETE FROM `{table.name}`"))
        db.session.execute(text("SET FOREIGN_KEY_CHECKS=1"))
        db.session.commit()
    shutil.rmtree(app.config["UPLOAD_DIR"], ignore_errors=True)
    os.makedirs(app.config["UPLOAD_DIR"], exist_ok=True)
    yield


def _client(app):
    client = app.test_client()
    client.environ_base["HTTP_X_REQUESTED_WITH"] = "pytest"
    return client


@pytest.fixture
def client(app):
    return _client(app)


@pytest.fixture
def new_client(app):
    """Factory for independent clients (each with its own cookie jar / session)."""
    return lambda: _client(app)


def png_bytes(width=64, height=48, color=(30, 120, 200), fmt="PNG"):
    buffer = io.BytesIO()
    Image.new("RGB", (width, height), color).save(buffer, format=fmt)
    return buffer.getvalue()


def create_user(app, email, role="citizen", name="Test User", password=PASSWORD):
    with app.app_context():
        user = User(name=name, email=email, password_hash=hash_password(password), role=role)
        db.session.add(user)
        db.session.commit()
        return user.user_id


@pytest.fixture
def citizen(app, new_client):
    create_user(app, "citizen@example.com", name="Priya Nair")
    c = new_client()
    r = c.post("/api/auth/login", json={"email": "citizen@example.com", "password": PASSWORD})
    assert r.status_code == 200
    return c


@pytest.fixture
def other_citizen(app, new_client):
    create_user(app, "other@example.com", name="Other Person")
    c = new_client()
    assert c.post("/api/auth/login", json={"email": "other@example.com", "password": PASSWORD}).status_code == 200
    return c


@pytest.fixture
def admin(app, new_client):
    create_user(app, "admin@example.com", role="admin", name="Ward Officer")
    c = new_client()
    assert c.post("/api/auth/login", json={"email": "admin@example.com", "password": PASSWORD}).status_code == 200
    return c


def complaint_form(**overrides):
    data = {
        "category": "pothole",
        "description": "Large pothole next to the bus stop, dangerous at night.",
        "latitude": "12.9784",
        "longitude": "77.6408",
        "address": "80 Feet Rd, Indiranagar",
        "photo": (io.BytesIO(png_bytes()), "photo.png"),
    }
    data.update(overrides)
    return {k: v for k, v in data.items() if v is not None}


def submit(client, **overrides):
    return client.post("/api/complaints", data=complaint_form(**overrides), content_type="multipart/form-data")
