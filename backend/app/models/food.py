"""Nutrition reference food catalog SQLAlchemy model."""

import uuid
from datetime import datetime

from sqlalchemy import DateTime, Float, Index, String, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.enums import FoodSource
from app.models.types import str_enum_type
from app.models.user import utc_now


class Food(Base):
    """Canonical food nutrition per 100g used for server-side calorie/macro math."""

    __tablename__ = "foods"
    __table_args__ = (
        Index("ix_foods_name_normalized", "name_normalized"),
        Index(
            "ix_foods_name_normalized_trgm",
            "name_normalized",
            postgresql_using="gin",
            postgresql_ops={"name_normalized": "gin_trgm_ops"},
        ),
    )

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    name_normalized: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String(100), default="General", nullable=False)
    source: Mapped[FoodSource] = mapped_column(
        str_enum_type(FoodSource),
        default=FoodSource.SEED,
        nullable=False,
    )
    kcal_100g: Mapped[float] = mapped_column(Float, nullable=False)
    protein_100g: Mapped[float] = mapped_column(Float, nullable=False)
    carbs_100g: Mapped[float] = mapped_column(Float, nullable=False)
    fat_100g: Mapped[float] = mapped_column(Float, nullable=False)
    default_serving_grams: Mapped[float] = mapped_column(Float, default=100.0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )
