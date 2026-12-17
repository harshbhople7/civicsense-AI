import logging

from flask import Blueprint
from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError

from ..errors import json_error
from ..extensions import db
from ..responses import ok

logger = logging.getLogger(__name__)
health_bp = Blueprint("health", __name__)


def check_database() -> dict:
    """Run a real query against MySQL. Never fakes a result."""
    try:
        version = db.session.execute(text("SELECT VERSION()")).scalar()
        return {"connected": True, "server_version": version}
    except SQLAlchemyError as exc:
        logger.error("Database health check failed: %s", exc)
        return {"connected": False, "error": "Database connection failed."}  # no connection details for clients


@health_bp.get("/health")
def health():
    database = check_database()
    body = {"status": "ok" if database["connected"] else "degraded", "service": "civicsense-api", "database": database}
    if database["connected"]:
        return ok(body)
    return json_error(503, "database_unavailable", "The database is unreachable.", data=body)
