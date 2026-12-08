"""Pydantic schemas for body-weight check-ins and progress analytics."""

from datetime import date as date_type
from typing import Literal

from pydantic import Field

from app.schemas.base import CamelModel

ProgressRange = Literal["7d", "30d", "90d"]


class AddWeightRequest(CamelModel):
    """Payload accepted by POST /progress/weight."""

    weight_kg: float = Field(ge=30, le=300)
    date: date_type | None = None
    note: str | None = Field(default=None, max_length=160)


class WeightEntryResponse(CamelModel):
    """Single weight check-in record matching frontend WeightEntry."""

    id: str
    date: str
    weight_kg: float
    note: str | None = None


class WeightPointResponse(CamelModel):
    """Compact {date, weightKg} point returned inside progress weights list."""

    date: str
    weight_kg: float


class DailyNutritionPointResponse(CamelModel):
    """Single day nutrition summary (satisfies both frontend DailyCaloriePoint & Part 9)."""

    date: str
    consumed_kcal: float
    kcal: float
    target_kcal: int
    protein: float
    carbs: float
    fat: float


class MacroSplitResponse(CamelModel):
    """Protein/carbs/fat triple (used for both daily gram averages and % calorie split)."""

    protein: float
    carbs: float
    fat: float


class ProgressStatsResponse(CamelModel):
    """Grouped progress summary stats."""

    avg_kcal: int
    days_on_target: int
    current_streak: int
    best_streak: int
    workouts_completed: int
    weight_change_kg: float


class ProgressResponse(CamelModel):
    """Full progress payload matching both /frontend/types/progress.ts and Part 9 spec."""

    range: ProgressRange
    weight_entries: list[WeightEntryResponse]
    weights: list[WeightPointResponse]
    calorie_history: list[DailyNutritionPointResponse]
    daily: list[DailyNutritionPointResponse]
    starting_weight_kg: float
    current_weight_kg: float
    goal_weight_kg: float | None = None
    weight_change_kg: float
    target_kcal: int
    avg_daily_kcal: int
    macro_averages: MacroSplitResponse
    macro_calorie_split: MacroSplitResponse
    days_on_target: int
    total_days: int
    current_streak: int
    best_streak: int
    workouts_completed: int
    stats: ProgressStatsResponse
    weekly_summary: str
    summary: str
