"""Pydantic schemas for X-Service-Key internal automation and MCP endpoints."""

from pydantic import AliasChoices, Field

from app.models import MealType
from app.schemas.base import CamelModel
from app.schemas.progress import ProgressStatsResponse


class InternalActiveUserResponse(CamelModel):
    """Minimal user identity returned by GET /internal/users for batch automations."""

    id: str
    email: str
    name: str


class InternalWeeklySummaryResponse(CamelModel):
    """Weekly stats + summary text returned by GET /internal/users/{id}/weekly-summary."""

    user_id: str
    email: str
    name: str
    range: str
    goal_weight_kg: float | None = None
    current_weight_kg: float
    stats: ProgressStatsResponse
    summary: str


class InternalLogMealRequest(CamelModel):
    """Payload accepted by POST /internal/users/{id}/meals."""

    food: str = Field(
        min_length=1,
        max_length=200,
        validation_alias=AliasChoices("food", "foodName", "name"),
    )
    grams: float = Field(gt=0, le=5000)
    meal_type: MealType = MealType.SNACK


class InternalNutritionLookupResponse(CamelModel):
    """Nutrition lookup response returned by GET /internal/nutrition for MCP tools."""

    food_id: str
    name: str
    category: str
    grams: float
    kcal: float
    protein: float
    carbs: float
    fat: float
    kcal100g: float = Field(serialization_alias="kcal100g")
    protein100g: float = Field(serialization_alias="protein100g")
    carbs100g: float = Field(serialization_alias="carbs100g")
    fat100g: float = Field(serialization_alias="fat100g")
