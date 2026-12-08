"""Pydantic schemas for Admin stats, paginated food CRUD, and Account management."""

from datetime import datetime
from typing import Any, Literal

from pydantic import AliasChoices, Field, field_validator

from app.models import FoodSource
from app.schemas.auth import _validate_password_strength
from app.schemas.base import CamelModel


class SignupDayPointResponse(CamelModel):
    """Daily user registration count for the last 14 days."""

    date: str
    count: int


class AdminStatsResponse(CamelModel):
    """Platform metrics returned by GET /admin/stats."""

    total_users: int
    meals_logged: int
    total_meals_logged: int
    avg_kcal_per_meal: float
    avg_daily_calories: float
    plans_generated: int
    active_plans_count: int
    total_foods: int
    signups_per_day: list[SignupDayPointResponse]


class AdminFoodUpsertRequest(CamelModel):
    """Validated food nutrition payload for POST/PUT /admin/foods."""

    name: str = Field(min_length=2, max_length=200)
    category: str = Field(default="General", min_length=2, max_length=100)
    kcal_100g: float = Field(
        ge=0,
        le=900,
        validation_alias=AliasChoices("kcalPer100g", "kcal100g", "kcal100G", "kcal_100g"),
    )
    protein_100g: float = Field(
        ge=0,
        le=100,
        validation_alias=AliasChoices(
            "proteinPer100g", "protein100g", "protein100G", "protein_100g"
        ),
    )
    carbs_100g: float = Field(
        ge=0,
        le=100,
        validation_alias=AliasChoices("carbsPer100g", "carbs100g", "carbs100G", "carbs_100g"),
    )
    fat_100g: float = Field(
        ge=0,
        le=100,
        validation_alias=AliasChoices("fatPer100g", "fat100g", "fat100G", "fat_100g"),
    )
    default_serving_grams: float = Field(default=100.0, gt=0, le=2000)

    @field_validator("name", "category")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 2:
            raise ValueError("Must be at least 2 characters.")
        return cleaned


class AdminFoodResponse(CamelModel):
    """Food record supporting both frontend FoodDatabaseItem and backend per-100g keys."""

    id: str
    name: str
    name_normalized: str
    category: str
    source: FoodSource
    kcal_per_100g: float
    protein_per_100g: float
    carbs_per_100g: float
    fat_per_100g: float
    kcal100g: float = Field(serialization_alias="kcal100g")
    protein100g: float = Field(serialization_alias="protein100g")
    carbs100g: float = Field(serialization_alias="carbs100g")
    fat100g: float = Field(serialization_alias="fat100g")
    default_serving_grams: float
    created_at: datetime

    @classmethod
    def from_food(cls, food: Any) -> "AdminFoodResponse":
        return cls(
            id=food.id,
            name=food.name,
            name_normalized=food.name_normalized,
            category=food.category,
            source=food.source,
            kcal_per_100g=food.kcal_100g,
            protein_per_100g=food.protein_100g,
            carbs_per_100g=food.carbs_100g,
            fat_per_100g=food.fat_100g,
            kcal100g=food.kcal_100g,
            protein100g=food.protein_100g,
            carbs100g=food.carbs_100g,
            fat100g=food.fat_100g,
            default_serving_grams=food.default_serving_grams,
            created_at=food.created_at,
        )


class AdminFoodsPageResponse(CamelModel):
    """Paginated food list returned by GET /admin/foods."""

    items: list[AdminFoodResponse]
    total: int
    page: int
    page_size: int


class ChangePasswordRequest(CamelModel):
    """Payload accepted by PUT /account/password."""

    current_password: str = Field(min_length=1)
    new_password: str

    @field_validator("new_password")
    @classmethod
    def validate_new_password(cls, value: str) -> str:
        return _validate_password_strength(value)


class DeleteAccountRequest(CamelModel):
    """Explicit confirmation payload required by DELETE /account."""

    confirm: Literal["DELETE"]
