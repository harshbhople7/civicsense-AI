from flask import Blueprint, Flask

from .admin import admin_bp
from .auth import auth_bp
from .complaints import complaints_bp
from .health import health_bp
from .public import public_bp
from .uploads import uploads_bp


def register_blueprints(app: Flask) -> None:
    api = Blueprint("api", __name__, url_prefix="/api")
    for blueprint in (health_bp, auth_bp, complaints_bp, admin_bp, uploads_bp, public_bp):
        api.register_blueprint(blueprint)
    app.register_blueprint(api)
