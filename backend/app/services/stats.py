from datetime import timedelta

from sqlalchemy import func, select, text

from ..extensions import db
from ..models import AiAnalysis, Complaint, DuplicateGroup, StatusHistory
from ..models.base import CATEGORIES, STATUSES, utcnow
from .priority import HIGH

WEEKS = 8


def admin_stats() -> dict:
    by_status = dict(db.session.execute(select(Complaint.status, func.count()).group_by(Complaint.status)).all())
    by_category = dict(db.session.execute(select(Complaint.category, func.count()).group_by(Complaint.category)).all())
    high_open = db.session.scalar(
        select(func.count()).select_from(Complaint).join(AiAnalysis, AiAnalysis.complaint_id == Complaint.complaint_id)
        .where(AiAnalysis.priority_score >= HIGH, Complaint.status != "resolved")
    )
    return {
        "totals": {
            "total": sum(by_status.values()),
            "pending": by_status.get("pending", 0),
            "inProgress": by_status.get("in_progress", 0),
            "resolved": by_status.get("resolved", 0),
            "highPriority": high_open or 0,
        },
        "trend": _weekly_trend(),
        "byCategory": [{"category": c, "count": by_category.get(c, 0)} for c in CATEGORIES],
        "byStatus": [{"status": s, "count": by_status.get(s, 0)} for s in STATUSES],
    }


def _weekly_trend() -> list[dict]:
    now = utcnow()
    span = timedelta(days=7)
    start = now - span * WEEKS
    buckets = [{"week": _label(start + span * i), "reports": 0, "resolved": 0} for i in range(WEEKS)]

    def index(moment):
        return min(WEEKS - 1, max(0, int((moment - start) / span)))

    for (created,) in db.session.execute(select(Complaint.created_at).where(Complaint.created_at >= start)):
        buckets[index(created)]["reports"] += 1
    for (resolved_at,) in db.session.execute(
        select(StatusHistory.updated_at).where(StatusHistory.new_status == "resolved", StatusHistory.updated_at >= start)
    ):
        buckets[index(resolved_at)]["resolved"] += 1
    return buckets


def _label(moment) -> str:
    return f"{moment.day} {moment:%b}"


def public_impact() -> dict:
    avg_minutes = db.session.scalar(
        text(
            "SELECT AVG(TIMESTAMPDIFF(MINUTE, c.created_at, h.first_at)) FROM complaints c "
            "JOIN (SELECT complaint_id, MIN(updated_at) AS first_at FROM status_history "
            "WHERE new_status <> 'pending' GROUP BY complaint_id) h ON h.complaint_id = c.complaint_id"
        )
    )
    return {
        "reports": db.session.scalar(select(func.count()).select_from(Complaint)) or 0,
        "resolved": db.session.scalar(select(func.count()).select_from(Complaint).where(Complaint.status == "resolved")) or 0,
        "avgResponseHours": round(float(avg_minutes) / 60) if avg_minutes is not None else None,
        "duplicatesMerged": db.session.scalar(select(func.count()).select_from(DuplicateGroup)) or 0,
    }
