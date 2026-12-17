from datetime import datetime, timezone

CATEGORIES = ("pothole", "garbage", "streetlight")
STATUSES = ("pending", "in_progress", "resolved")
ROLES = ("citizen", "admin")


def utcnow() -> datetime:
    """Naive UTC timestamp (MySQL DATETIME has no timezone; everything is stored as UTC)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)
