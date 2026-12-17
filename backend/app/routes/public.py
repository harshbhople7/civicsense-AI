from flask import Blueprint

from ..responses import ok
from ..services.stats import public_impact

public_bp = Blueprint("public", __name__, url_prefix="/public")


@public_bp.get("/impact")
def impact():
    """Aggregate counts only, safe to show on the public landing page."""
    return ok(public_impact())
