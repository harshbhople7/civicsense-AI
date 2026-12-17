"""CivicSense AI backend application factory."""
import logging
import os

from flask import Flask

from .config import Config
from .errors import register_error_handlers
from .extensions import cors, db, limiter
from .routes import register_blueprints
from .security import register_security


def create_app(overrides: dict | None = None) -> Flask:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    app = Flask(__name__)
    config = Config()  # raises ConfigError with a clear message if env is incomplete
    app.config.update(config.as_mapping())
    if overrides:
        app.config.update(overrides)
    os.makedirs(app.config["UPLOAD_DIR"], exist_ok=True)

    db.init_app(app)
    limiter.init_app(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
        allow_headers=["Content-Type", "X-Requested-With"],
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    )

    register_security(app)
    register_error_handlers(app)
    register_blueprints(app)

    from . import cli  # noqa: PLC0415

    cli.register(app)
    return app
