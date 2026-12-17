from flask import Blueprint, request

from ..models import CATEGORIES, STATUSES
from ..responses import ok
from ..security import role_required
from ..services import complaints as svc
from ..services.stats import admin_stats
from ..validation import Fields

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


def _optional_choice(f: Fields, name, allowed):
    if request.args.get(name):
        return f.choice(name, allowed)
    return None


@admin_bp.get("/complaints")
@role_required("admin")
def all_complaints():
    f = Fields(request.args)
    status = _optional_choice(f, "status", STATUSES)
    category = _optional_choice(f, "category", CATEGORIES)
    priority = _optional_choice(f, "priority", {"high", "medium", "low"})
    q = f.text("q", max_len=100, required=False, label="search")
    page = f.number("page", minimum=1, maximum=100000) if request.args.get("page") else 1
    limit = f.number("limit", minimum=1, maximum=200) if request.args.get("limit") else 100
    f.done()
    items, total = svc.list_admin(status=status, category=category, priority=priority, q=q, page=int(page), limit=int(limit))
    return ok(svc.serialize_many(items), meta={"total": total, "page": int(page), "limit": int(limit)})


@admin_bp.get("/stats")
@role_required("admin")
def stats():
    return ok(admin_stats())
