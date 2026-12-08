"""Pydantic schemas for dashboard summary and water tracking endpoints."""

from pydantic import Field

from app.models import MealType
from app.schemas.base import CamelModel
from app.schemas.meal import MealLogResponse


class MacroProgressResponse(CamelModel):
    """Consumed vs daily target grams for a single macronutrient."""

    consumed: float
    target: int


class WaterCreateRequest(CamelModel):
    """Payload accepted by POST /water."""

    amount_ml: int = Field(ge=1, le=2000)


class WaterLogResponse(CamelModel):
    """Response returned by POST /water with updated daily total."""

    id: str
    amount_ml: int
    total_ml: int


class WaterDeleteResponse(CamelModel):
    """Response returned by DELETE /water/{id}."""

    detail: str
    total_ml: int


class DashboardTodayResponse(CamelModel):
    """Today's calorie, macro, water, streak, and grouped meal summary."""

    user_name: str
    date: str
    target_kcal: int
    consumed_kcal: float
    remaining_kcal: float
    over_target: bool
    protein: MacroProgressResponse
    carbs: MacroProgressResponse
    fat: MacroProgressResponse
    water_ml: int
    water_target_ml: int
    meals_today: list[MealLogResponse]
    meals_grouped: dict[MealType, list[MealLogResponse]]
    streak_days: int
    today_workout_title: str | None = None
    today_workout_duration_min: int | None = None
