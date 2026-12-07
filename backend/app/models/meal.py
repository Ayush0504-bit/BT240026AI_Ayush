"""Meal logging and detected/confirmed food item ORM models."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.enums import MealType
from app.models.types import str_enum_type
from app.models.user import utc_now


class MealLog(Base):
    """A logged meal entry with photo reference and summed calorie/macro totals."""

    __tablename__ = "meal_logs"
    __table_args__ = (Index("ix_meal_logs_user_logged_at", "user_id", "logged_at"),)

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    photo_url: Mapped[str] = mapped_column(String(512), default="", nullable=False)
    meal_type: Mapped[MealType] = mapped_column(str_enum_type(MealType), nullable=False)
    logged_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )
    total_kcal: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_protein: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_carbs: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    total_fat: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )

    items: Mapped[list["MealItem"]] = relationship(
        back_populates="meal_log",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class MealItem(Base):
    """Individual food portion belonging to a MealLog."""

    __tablename__ = "meal_items"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    meal_log_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("meal_logs.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    food_id: Mapped[str | None] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("foods.id", ondelete="SET NULL"),
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    grams: Mapped[float] = mapped_column(Float, nullable=False)
    kcal: Mapped[float] = mapped_column(Float, nullable=False)
    protein: Mapped[float] = mapped_column(Float, nullable=False)
    carbs: Mapped[float] = mapped_column(Float, nullable=False)
    fat: Mapped[float] = mapped_column(Float, nullable=False)
    confidence: Mapped[float] = mapped_column(Float, default=1.0, nullable=False)

    meal_log: Mapped[MealLog] = relationship(back_populates="items")
