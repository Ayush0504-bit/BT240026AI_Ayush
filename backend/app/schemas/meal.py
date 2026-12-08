"""Pydantic schemas for meal photo analysis, logging, and history responses."""

from datetime import datetime

from pydantic import Field

from app.models import MealLog, MealType
from app.schemas.base import CamelModel


class MacroTotalsResponse(CamelModel):
    """Summed nutrition totals for a meal draft or logged meal."""

    kcal: float
    protein: float
    carbs: float
    fat: float


class MealItemInput(CamelModel):
    """Client item payload for creating/updating a meal; macro numbers are always recomputed."""

    food_id: str | None = None
    name: str = Field(min_length=1, max_length=200)
    grams: float = Field(gt=0, le=5000)
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    # Optional client macro fields accepted for frontend type compatibility, never trusted.
    kcal: float | None = None
    protein: float | None = None
    carbs: float | None = None
    fat: float | None = None


class AnalyzedFoodItemResponse(CamelModel):
    """Single detected item in POST /meals/analyze draft output."""

    id: str | None = None
    food_id: str | None = None
    name: str
    grams: float
    kcal: float
    protein: float
    carbs: float
    fat: float
    confidence: float
    unmatched: bool = False
    kcal100g: float = Field(default=0.0, serialization_alias="kcal100g")
    protein100g: float = Field(default=0.0, serialization_alias="protein100g")
    carbs100g: float = Field(default=0.0, serialization_alias="carbs100g")
    fat100g: float = Field(default=0.0, serialization_alias="fat100g")


class AnalyzeMealResponse(CamelModel):
    """Draft nutrition estimation returned by POST /meals/analyze (not yet persisted)."""

    photo_url: str
    items: list[AnalyzedFoodItemResponse]
    totals: MacroTotalsResponse


class CreateMealRequest(CamelModel):
    """Confirmed meal payload accepted by POST /meals."""

    meal_type: MealType
    photo_url: str = Field(default="", max_length=512)
    logged_at: datetime | None = None
    items: list[MealItemInput] = Field(min_length=1)


class UpdateMealRequest(CamelModel):
    """Meal edit payload accepted by PUT /meals/{id} and PATCH /meals/{id}."""

    meal_type: MealType | None = None
    logged_at: datetime | None = None
    items: list[MealItemInput] | None = Field(default=None, min_length=1)


class MealItemResponse(CamelModel):
    """Saved food item returned inside MealLogResponse."""

    id: str
    food_id: str | None = None
    name: str
    grams: float
    kcal: float
    protein: float
    carbs: float
    fat: float
    confidence: float


class MealLogResponse(CamelModel):
    """Persisted meal record matching /frontend/types/meal.ts MealLog."""

    id: str
    photo_url: str
    meal_type: MealType
    logged_at: datetime
    items: list[MealItemResponse]
    totals: MacroTotalsResponse

    @classmethod
    def from_meal_log(cls, meal_log: MealLog) -> "MealLogResponse":
        """Serialize a SQLAlchemy MealLog ORM model to the frontend MealLog shape."""
        return cls(
            id=meal_log.id,
            photo_url=meal_log.photo_url,
            meal_type=meal_log.meal_type,
            logged_at=meal_log.logged_at,
            items=[MealItemResponse.model_validate(item) for item in meal_log.items],
            totals=MacroTotalsResponse(
                kcal=round(meal_log.total_kcal, 1),
                protein=round(meal_log.total_protein, 1),
                carbs=round(meal_log.total_carbs, 1),
                fat=round(meal_log.total_fat, 1),
            ),
        )
