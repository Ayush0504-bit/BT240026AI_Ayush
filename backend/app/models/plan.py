"""Weekly nutrition & workout plan ORM models."""

import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    Uuid,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.enums import MealType, PlanStatus
from app.models.types import str_enum_type
from app.models.user import utc_now


class WeeklyPlan(Base):
    """Seven-day personalized nutrition and workout schedule for a user."""

    __tablename__ = "weekly_plans"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[PlanStatus] = mapped_column(
        str_enum_type(PlanStatus),
        default=PlanStatus.ACTIVE,
        nullable=False,
    )
    targets_snapshot: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )

    days: Mapped[list["PlanDay"]] = relationship(
        back_populates="plan",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class PlanDay(Base):
    """Single day (0=Mon .. 6=Sun) inside a WeeklyPlan."""

    __tablename__ = "plan_days"
    __table_args__ = (
        CheckConstraint("day_index >= 0 AND day_index <= 6", name="ck_plan_days_day_index_range"),
    )

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    plan_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("weekly_plans.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    day_index: Mapped[int] = mapped_column(Integer, nullable=False)
    total_kcal: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)

    plan: Mapped[WeeklyPlan] = relationship(back_populates="days")
    meals: Mapped[list["PlanMeal"]] = relationship(
        back_populates="plan_day",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    workout: Mapped["Workout | None"] = relationship(
        back_populates="plan_day",
        uselist=False,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class PlanMeal(Base):
    """Planned breakfast, lunch, snack, or dinner slot on a PlanDay."""

    __tablename__ = "plan_meals"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    plan_day_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("plan_days.id", ondelete="CASCADE"),
        index=True,
        nullable=False,
    )
    meal_type: Mapped[MealType] = mapped_column(str_enum_type(MealType), nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, default="", nullable=False)
    items: Mapped[list[Any]] = mapped_column(JSON, default=list, nullable=False)
    kcal: Mapped[float] = mapped_column(Float, nullable=False)
    protein: Mapped[float] = mapped_column(Float, nullable=False)
    carbs: Mapped[float] = mapped_column(Float, nullable=False)
    fat: Mapped[float] = mapped_column(Float, nullable=False)

    plan_day: Mapped[PlanDay] = relationship(back_populates="meals")


class Workout(Base):
    """Planned workout or rest day linked 1-to-1 with a PlanDay."""

    __tablename__ = "workouts"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    plan_day_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("plan_days.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    focus: Mapped[str] = mapped_column(String(120), default="", nullable=False)
    duration_min: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    is_rest_day: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    exercises: Mapped[list[dict[str, Any]]] = mapped_column(JSON, default=list, nullable=False)
    completed_indexes: Mapped[list[int]] = mapped_column(JSON, default=list, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    plan_day: Mapped[PlanDay] = relationship(back_populates="workout")
