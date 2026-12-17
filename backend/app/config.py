"""Application configuration, loaded entirely from environment variables."""
import os
from datetime import timedelta

from dotenv import load_dotenv
from sqlalchemy.engine import URL

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# Load backend/.env (if present). Real environment variables take precedence.
load_dotenv(os.path.join(BACKEND_DIR, ".env"))


class ConfigError(RuntimeError):
    """Raised when required configuration is missing or invalid."""


def _required(name: str) -> str:
    value = os.environ.get(name)
    if value is None or value.strip() == "":
        raise ConfigError(
            f"Missing required environment variable '{name}'. "
            "Copy backend/.env.example to backend/.env and fill it in."
        )
    return value


def _number(name: str, default: float, minimum: float, maximum: float) -> float:
    raw = os.environ.get(name)
    try:
        value = float(raw) if raw not in (None, "") else float(default)
    except ValueError as exc:
        raise ConfigError(f"Environment variable '{name}' must be a number, got {raw!r}.") from exc
    if not minimum <= value <= maximum:
        raise ConfigError(f"Environment variable '{name}' must be between {minimum} and {maximum}.")
    return value


def _flag(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _secret_key() -> str:
    key = _required("SECRET_KEY")
    if len(key) < 32:
        raise ConfigError("SECRET_KEY must be at least 32 characters. Generate one with: python -c \"import secrets; print(secrets.token_hex(32))\"")
    return key


def _database_uri() -> str:
    # URL.create safely escapes special characters in the password.
    return URL.create(
        drivername="mysql+pymysql",
        username=_required("DB_USER"),
        password=_required("DB_PASSWORD"),
        host=os.environ.get("DB_HOST", "127.0.0.1"),
        port=int(_number("DB_PORT", 3306, 1, 65535)),
        database=_required("DB_NAME"),
        query={"charset": "utf8mb4"},
    ).render_as_string(hide_password=False)


def _connect_args() -> dict:
    args: dict = {"connect_timeout": 5}
    ca = os.environ.get("DB_SSL_CA", "").strip()
    if ca:
        if not os.path.isfile(ca):
            raise ConfigError(f"DB_SSL_CA points to a file that does not exist: {ca}")
        args.update(ssl_ca=ca, ssl_verify_cert=True, ssl_verify_identity=True)
    return args


class Config:
    """Flask config. Instantiated lazily so importing never fails on missing env."""

    def __init__(self) -> None:
        # Core / sessions
        self.SECRET_KEY = _secret_key()
        self.SESSION_COOKIE_HTTPONLY = True
        self.SESSION_COOKIE_SAMESITE = "Lax"
        self.SESSION_COOKIE_SECURE = _flag("SESSION_COOKIE_SECURE", False)
        self.SESSION_COOKIE_NAME = "civicsense_session"
        self.PERMANENT_SESSION_LIFETIME = timedelta(days=7)
        self.JSON_SORT_KEYS = False

        # Database
        self.SQLALCHEMY_DATABASE_URI = _database_uri()
        self.SQLALCHEMY_TRACK_MODIFICATIONS = False
        self.SQLALCHEMY_ENGINE_OPTIONS = {
            "pool_pre_ping": True,
            "pool_recycle": 280,
            "connect_args": _connect_args(),
        }

        # CORS
        self.CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "").split(",") if o.strip()]
        if "*" in self.CORS_ORIGINS:
            raise ConfigError("CORS_ORIGINS must list explicit origins; '*' is not allowed because cookies are used.")

        # Uploads
        upload_dir = os.environ.get("UPLOAD_DIR", "uploads")
        self.UPLOAD_DIR = upload_dir if os.path.isabs(upload_dir) else os.path.join(BACKEND_DIR, upload_dir)
        self.MAX_IMAGE_BYTES = int(_number("MAX_IMAGE_MB", 8, 0.1, 50) * 1024 * 1024)
        self.MAX_CONTENT_LENGTH = int(_number("MAX_REQUEST_MB", 10, 0.1, 100) * 1024 * 1024)

        # Behaviour
        self.DUPLICATE_RADIUS_M = _number("DUPLICATE_RADIUS_M", 50, 1, 5000)
        self.RATELIMIT_ENABLED = _flag("RATELIMIT_ENABLED", True)
        self.RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")
        self.RATELIMIT_HEADERS_ENABLED = True

    def as_mapping(self) -> dict:
        return {k: v for k, v in vars(self).items() if k.isupper()}
