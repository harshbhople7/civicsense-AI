"""Complaint workflows: create, query, serialise, update status."""
import re
from datetime import timezone
from decimal import Decimal

from sqlalchemy import func, or_, select, update
from sqlalchemy.orm import selectinload

from ..errors import ApiError
from ..extensions import db
from ..models import AiAnalysis, Complaint, DuplicateGroup, StatusHistory, User
from .geo import bounding_box, haversine_m
from .images import delete_image, write_image
from .priority import HIGH, MEDIUM, compute_priority, priority_factors

LABELS = {"pothole": "Pothole", "garbage": "Garbage accumulation", "streetlight": "Broken streetlight"}
STATUS_LABELS = {"pending": "pending", "in_progress": "in progress", "resolved": "resolved"}
_ID_RE = re.compile(r"(?:cs-)?(\d{1,9})", re.IGNORECASE)


# ----- identifiers & formatting -------------------------------------------------------------

def public_id(complaint_id: int) -> str:
    return f"CS-{complaint_id}"


def parse_public_id(raw: str) -> int | None:
    match = _ID_RE.fullmatch((raw or "").strip())
    return int(match.group(1)) if match else None


def iso(dt) -> str:
    return dt.replace(tzinfo=timezone.utc).isoformat().replace("+00:00", "Z")


def _query(with_history: bool = False):
    options = [selectinload(Complaint.analysis), selectinload(Complaint.duplicate_link)]
    if with_history:
        options.append(selectinload(Complaint.history))
    return select(Complaint).options(*options)


# ----- serialisation ------------------------------------------------------------------------

def _group_counts(complaints: list[Complaint]) -> dict[int, int]:
    ids = {c.complaint_id for c in complaints} | {c.duplicate_link.primary_complaint_id for c in complaints if c.duplicate_link}
    if not ids:
        return {}
    rows = db.session.execute(
        select(DuplicateGroup.primary_complaint_id, func.count()).where(DuplicateGroup.primary_complaint_id.in_(ids)).group_by(DuplicateGroup.primary_complaint_id)
    ).all()
    return dict(rows)


def _actor(entry: StatusHistory) -> str:
    if entry.updater is None:
        return "CivicSense"
    return "Citizen" if entry.updater.role == "citizen" else "Authority"


def serialize_many(complaints: list[Complaint], *, with_history: bool = False, extra: dict | None = None) -> list[dict]:
    counts = _group_counts(complaints)
    return [_serialize(c, counts, with_history, (extra or {}).get(c.complaint_id)) for c in complaints]


def serialize(complaint: Complaint, *, with_history: bool = True) -> dict:
    return serialize_many([complaint], with_history=with_history)[0]


def _serialize(c: Complaint, counts: dict, with_history: bool, extra: dict | None) -> dict:
    link = c.duplicate_link
    group_size = counts.get(link.primary_complaint_id if link else c.complaint_id, 0)
    analysis = c.analysis
    data = {
        "id": public_id(c.complaint_id),
        "title": f"{LABELS[c.category]} reported" + (f" at {c.address}" if c.address else ""),
        "description": c.description,
        "category": c.category,
        "status": c.status,
        "priorityScore": analysis.priority_score if analysis else 0,
        "priorityFactors": priority_factors(c.category, group_size),
        "duplicateCount": group_size,
        "duplicateOf": public_id(link.primary_complaint_id) if link else None,
        "detectedCategory": analysis.detected_category if analysis else None,
        "aiConfidence": analysis.confidence if analysis else None,
        "aiStatus": "analysed" if analysis and analysis.detected_category else "pending",
        "photoUrl": f"/api/uploads/{c.image_path}",
        "location": {"lat": float(c.latitude), "lng": float(c.longitude), "address": c.address},
        "submittedAt": iso(c.created_at),
    }
    if with_history:
        data["history"] = [{"status": h.new_status, "at": iso(h.updated_at), "by": _actor(h), "note": h.note} for h in c.history]
    if extra:
        data.update(extra)
    return data


# ----- creation -----------------------------------------------------------------------------

def find_primary(category: str, lat: float, lng: float, radius_m: float, exclude_id: int | None = None) -> Complaint | None:
    """Nearest still-open, non-duplicate complaint of the same category within `radius_m`."""
    min_lat, max_lat, min_lng, max_lng = bounding_box(lat, lng, radius_m)
    stmt = (
        select(Complaint)
        .outerjoin(DuplicateGroup, DuplicateGroup.complaint_id == Complaint.complaint_id)
        .where(
            Complaint.category == category,
            Complaint.status != "resolved",
            DuplicateGroup.group_id.is_(None),
            Complaint.latitude.between(min_lat, max_lat),
            Complaint.longitude.between(min_lng, max_lng),
        )
    )
    if exclude_id is not None:
        stmt = stmt.where(Complaint.complaint_id != exclude_id)
    best, best_key = None, None
    for candidate in db.session.scalars(stmt):
        distance = haversine_m(lat, lng, float(candidate.latitude), float(candidate.longitude))
        if distance <= radius_m and (best_key is None or (distance, candidate.created_at) < best_key):
            best, best_key = candidate, (distance, candidate.created_at)
    return best


def _refresh_group_priority(primary_id: int, category: str) -> int:
    """Recompute the issue's score and apply it to the primary and every merged duplicate."""
    dupe_ids = list(db.session.scalars(select(DuplicateGroup.complaint_id).where(DuplicateGroup.primary_complaint_id == primary_id)))
    score = compute_priority(category, len(dupe_ids))
    db.session.execute(update(AiAnalysis).where(AiAnalysis.complaint_id.in_([primary_id, *dupe_ids])).values(priority_score=score))
    return score


def create_complaint(user: User, values: dict, prepared_image, *, upload_dir: str, radius_m: float) -> Complaint:
    filename = write_image(prepared_image, upload_dir)
    try:
        complaint = Complaint(
            user_id=user.user_id,
            category=values["category"],
            description=values["description"],
            image_path=filename,
            latitude=Decimal(str(round(values["latitude"], 6))),
            longitude=Decimal(str(round(values["longitude"], 6))),
            address=values.get("address"),
        )
        db.session.add(complaint)
        db.session.flush()

        primary = find_primary(complaint.category, values["latitude"], values["longitude"], radius_m, exclude_id=complaint.complaint_id)
        if primary:
            db.session.add(DuplicateGroup(complaint_id=complaint.complaint_id, primary_complaint_id=primary.complaint_id))
        db.session.add(AiAnalysis(complaint_id=complaint.complaint_id, priority_score=compute_priority(complaint.category, 0)))
        db.session.flush()
        if primary:
            _refresh_group_priority(primary.complaint_id, primary.category)

        db.session.add(StatusHistory(complaint_id=complaint.complaint_id, old_status=None, new_status="pending", updated_by=user.user_id, note="Complaint submitted with photo and location."))
        db.session.commit()
    except Exception:
        db.session.rollback()
        delete_image(upload_dir, filename)
        raise
    return db.session.scalars(_query(True).where(Complaint.complaint_id == complaint.complaint_id)).one()


def replace_image(complaint: Complaint, prepared_image, upload_dir: str) -> None:
    new_name, old_name = write_image(prepared_image, upload_dir), complaint.image_path
    try:
        complaint.image_path = new_name
        db.session.commit()
    except Exception:
        db.session.rollback()
        delete_image(upload_dir, new_name)
        raise
    delete_image(upload_dir, old_name)


# ----- queries ------------------------------------------------------------------------------

def get_complaint(complaint_id: int, *, with_history: bool = True) -> Complaint:
    complaint = db.session.scalars(_query(with_history).where(Complaint.complaint_id == complaint_id)).one_or_none()
    if complaint is None:
        raise ApiError(404, "not_found", f"No complaint with ID {public_id(complaint_id)} exists.")
    return complaint


def list_mine(user_id: int, limit: int = 200) -> list[Complaint]:
    stmt = _query(True).where(Complaint.user_id == user_id).order_by(Complaint.created_at.desc(), Complaint.complaint_id.desc()).limit(limit)
    return list(db.session.scalars(stmt))


def list_admin(*, status=None, category=None, priority=None, q=None, page=1, limit=100) -> tuple[list[Complaint], int]:
    conditions = []
    if status:
        conditions.append(Complaint.status == status)
    if category:
        conditions.append(Complaint.category == category)
    if priority == "high":
        conditions.append(AiAnalysis.priority_score >= HIGH)
    elif priority == "medium":
        conditions.append(AiAnalysis.priority_score.between(MEDIUM, HIGH - 1))
    elif priority == "low":
        conditions.append(AiAnalysis.priority_score < MEDIUM)
    if q:
        like = f"%{q.replace('%', r'\%').replace('_', r'\_')}%"
        search = [Complaint.description.like(like), Complaint.address.like(like)]
        parsed = parse_public_id(q)
        if parsed is not None:
            search.append(Complaint.complaint_id == parsed)
        conditions.append(or_(*search))

    base = select(Complaint).join(AiAnalysis, AiAnalysis.complaint_id == Complaint.complaint_id).where(*conditions)
    total = db.session.scalar(select(func.count()).select_from(base.subquery()))
    stmt = (
        _query(False)
        .join(AiAnalysis, AiAnalysis.complaint_id == Complaint.complaint_id)
        .where(*conditions)
        .order_by(AiAnalysis.priority_score.desc(), Complaint.created_at.desc())
        .limit(limit)
        .offset((page - 1) * limit)
    )
    return list(db.session.scalars(stmt)), total


def list_nearby(lat: float, lng: float, *, exclude_user_id: int, radius_km: float = 15, limit: int = 30) -> tuple[list[Complaint], dict]:
    min_lat, max_lat, min_lng, max_lng = bounding_box(lat, lng, radius_km * 1000)
    stmt = _query(False).where(
        Complaint.user_id != exclude_user_id,
        Complaint.status != "resolved",
        Complaint.latitude.between(min_lat, max_lat),
        Complaint.longitude.between(min_lng, max_lng),
    )
    found = []
    for c in db.session.scalars(stmt):
        km = haversine_m(lat, lng, float(c.latitude), float(c.longitude)) / 1000
        if km <= radius_km:
            found.append((km, c))
    found.sort(key=lambda pair: pair[0])
    found = found[:limit]
    return [c for _, c in found], {c.complaint_id: {"distanceKm": round(km, 2)} for km, c in found}


# ----- status updates -----------------------------------------------------------------------

def update_status(complaint: Complaint, new_status: str, note: str | None, admin: User) -> Complaint:
    if complaint.status == new_status:
        raise ApiError(409, "conflict", f"This complaint is already {STATUS_LABELS[new_status]}.")

    targets = [(complaint, note or f"Status changed to {STATUS_LABELS[new_status]}.")]
    # Reports merged into this issue follow the primary report through its lifecycle.
    merged = db.session.scalars(
        _query(False).join(DuplicateGroup, DuplicateGroup.complaint_id == Complaint.complaint_id).where(
            DuplicateGroup.primary_complaint_id == complaint.complaint_id, Complaint.status != new_status
        )
    )
    targets += [(c, f"Updated together with {public_id(complaint.complaint_id)}, which this report was merged into.") for c in merged]

    try:
        for target, text in targets:
            db.session.add(StatusHistory(complaint_id=target.complaint_id, old_status=target.status, new_status=new_status, updated_by=admin.user_id, note=text))
            target.status = new_status
        db.session.commit()
    except Exception:
        db.session.rollback()
        raise
    db.session.expire_all()
    return get_complaint(complaint.complaint_id)
