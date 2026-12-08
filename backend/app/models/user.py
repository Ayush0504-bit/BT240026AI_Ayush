"""User and Profile SQLAlchemy ORM models."""

import uuid
from datetime import UTC, datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.db import Base
from app.models.enums import ActivityLevel, DietType, FitnessGoal, Gender, UnitSystem, UserRole
from app.models.types import StringArrayType, str_enum_type


def utc_now() -> datetime:
    """Return a timezone-aware UTC timestamp."""
    return datetime.now(UTC)


class User(Base):
    """Registered account holder with role-based access ('user' or 'admin')."""

    __tablename__ = "users"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        str_enum_type(UserRole),
        default=UserRole.USER,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )

    profile: Mapped["Profile | None"] = relationship(
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan",
        passive_deletes=True,
    )


class Profile(Base):
    """Onboarding measurements, diet preferences, and calculated daily targets."""

    __tablename__ = "profiles"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    age: Mapped[int] = mapped_column(Integer, nullable=False)
    gender: Mapped[Gender] = mapped_column(str_enum_type(Gender), nullable=False)
    height_cm: Mapped[float] = mapped_column(Float, nullable=False)
    weight_kg: Mapped[float] = mapped_column(Float, nullable=False)
    goal_weight_kg: Mapped[float | None] = mapped_column(Float, nullable=True)
    activity_level: Mapped[ActivityLevel] = mapped_column(
        str_enum_type(ActivityLevel),
        nullable=False,
    )
    goal: Mapped[FitnessGoal] = mapped_column(str_enum_type(FitnessGoal), nullable=False)
    diet_type: Mapped[DietType] = mapped_column(str_enum_type(DietType), nullable=False)
    allergies: Mapped[list[str]] = mapped_column(
        StringArrayType,
        default=list,
        nullable=False,
    )
    units: Mapped[UnitSystem] = mapped_column(
        str_enum_type(UnitSystem),
        default=UnitSystem.METRIC,
        nullable=False,
    )
    timezone: Mapped[str] = mapped_column(String(64), default="Asia/Kolkata", nullable=False)
    target_kcal: Mapped[int] = mapped_column(Integer, nullable=False)
    target_protein: Mapped[int] = mapped_column(Integer, nullable=False)
    target_carbs: Mapped[int] = mapped_column(Integer, nullable=False)
    target_fat: Mapped[int] = mapped_column(Integer, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        onupdate=utc_now,
        nullable=False,
    )

    user: Mapped[User] = relationship(back_populates="profile")
