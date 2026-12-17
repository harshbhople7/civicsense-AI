from datetime import datetime
from decimal import Decimal

from sqlalchemy import DateTime, Enum, Float, ForeignKey, Index, Numeric, SmallInteger, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ..extensions import db
from .base import CATEGORIES, STATUSES, utcnow
from .user import User


class Complaint(db.Model):
    __tablename__ = "complaints"
    __table_args__ = (
        Index("ix_complaints_status", "status"),
        Index("ix_complaints_user_id", "user_id"),
        Index("ix_complaints_created_at", "created_at"),
        Index("ix_complaints_category_geo", "category", "latitude", "longitude"),
        {"mysql_auto_increment": "1001"},  # public IDs start at CS-1001
    )

    complaint_id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.user_id", ondelete="RESTRICT"))
    category: Mapped[str] = mapped_column(Enum(*CATEGORIES, name="complaint_category"))
    description: Mapped[str] = mapped_column(Text)
    image_path: Mapped[str] = mapped_column(String(255))  # file name inside UPLOAD_DIR, never a client-supplied name
    latitude: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    longitude: Mapped[Decimal] = mapped_column(Numeric(9, 6))
    status: Mapped[str] = mapped_column(Enum(*STATUSES, name="complaint_status"), default="pending", server_default="pending")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, server_default=func.now())
    # Supporting column (not in the original spec): the optional landmark/address typed in the report form.
    address: Mapped[str | None] = mapped_column(String(255), nullable=True)

    owner: Mapped[User] = relationship(lazy="joined")
    analysis: Mapped["AiAnalysis | None"] = relationship(back_populates="complaint", uselist=False, cascade="all, delete-orphan")
    duplicate_link: Mapped["DuplicateGroup | None"] = relationship(
        back_populates="complaint", uselist=False, foreign_keys="DuplicateGroup.complaint_id", cascade="all, delete-orphan"
    )
    history: Mapped[list["StatusHistory"]] = relationship(
        back_populates="complaint", order_by="StatusHistory.updated_at, StatusHistory.history_id", cascade="all, delete-orphan"
    )


class AiAnalysis(db.Model):
    __tablename__ = "ai_analysis"

    analysis_id: Mapped[int] = mapped_column(primary_key=True)
    complaint_id: Mapped[int] = mapped_column(ForeignKey("complaints.complaint_id", ondelete="CASCADE"), unique=True)
    # NULL until the image model (Phase 4) has analysed the photo. Never faked.
    detected_category: Mapped[str | None] = mapped_column(Enum(*CATEGORIES, name="detected_category"), nullable=True)
    confidence: Mapped[float | None] = mapped_column(Float, nullable=True)
    priority_score: Mapped[int] = mapped_column(SmallInteger)

    complaint: Mapped[Complaint] = relationship(back_populates="analysis")


class DuplicateGroup(db.Model):
    """One row per complaint that was merged into an earlier (primary) complaint."""

    __tablename__ = "duplicate_groups"

    group_id: Mapped[int] = mapped_column(primary_key=True)
    complaint_id: Mapped[int] = mapped_column(ForeignKey("complaints.complaint_id", ondelete="CASCADE"), unique=True)
    primary_complaint_id: Mapped[int] = mapped_column(ForeignKey("complaints.complaint_id", ondelete="CASCADE"), index=True)

    complaint: Mapped[Complaint] = relationship(back_populates="duplicate_link", foreign_keys=[complaint_id])


class StatusHistory(db.Model):
    __tablename__ = "status_history"

    history_id: Mapped[int] = mapped_column(primary_key=True)
    complaint_id: Mapped[int] = mapped_column(ForeignKey("complaints.complaint_id", ondelete="CASCADE"), index=True)
    old_status: Mapped[str | None] = mapped_column(Enum(*STATUSES, name="old_status"), nullable=True)  # NULL for the first entry
    new_status: Mapped[str] = mapped_column(Enum(*STATUSES, name="new_status"))
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, server_default=func.now())
    # Supporting columns (not in the original spec): who made the change and the note shown to the citizen.
    updated_by: Mapped[int | None] = mapped_column(ForeignKey("users.user_id", ondelete="SET NULL"), nullable=True)
    note: Mapped[str | None] = mapped_column(String(500), nullable=True)

    complaint: Mapped[Complaint] = relationship(back_populates="history")
    updater: Mapped[User | None] = relationship(lazy="joined")
