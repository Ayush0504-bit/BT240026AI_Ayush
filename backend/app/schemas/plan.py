"""Pydantic schemas for 7-day meal & workout plans matching /frontend/types/plan.ts."""

from datetime import datetime
from typing import Literal

from pydantic import AliasChoices, Field, field_validator

from app.models import DietType, FitnessGoal, MealType, PlanStatus
from app.schemas.base import CamelModel

EquipmentType = Literal["none", "home", "gym"]


class GeneratePlanRequest(CamelModel):
    """Options accepted by POST /plans/generate."""

    diet_type: DietType | None = None
    allergies: list[str] | None = None
    cuisine: str | None = Field(default=None, max_length=100)
    workout_days: int = Field(
        default=4,
        ge=2,
        le=6,
        validation_alias=AliasChoices("workoutDays", "workoutDaysPerWeek", "workout_days"),
    )
    equipment: EquipmentType = "home"


class PlanIngredientItemResponse(CamelModel):
    """Verified ingredient entry usable directly in POST /meals ('Log this meal')."""

    food_id: str | None = None
    name: str
    grams: float
    kcal: float
    protein: float
    carbs: float
    fat: float
    confidence: float = 1.0


class PlanMealResponse(CamelModel):
    """Single planned meal inside a PlanDay."""

    id: str
    meal_type: MealType
    title: str
    description: str
    ingredients: list[str]
    items: list[PlanIngredientItemResponse]
    kcal: float
    protein: float
    carbs: float
    fat: float


class PlanExerciseResponse(CamelModel):
    """Single exercise inside a planned Workout."""

    name: str
    sets: int
    reps: str
    rest_seconds: int = 60

    @field_validator("reps", mode="before")
    @classmethod
    def coerce_reps_to_str(cls, value: object) -> str:
        return str(value)


class WorkoutProgressRequest(CamelModel):
    """Payload accepted by PATCH /plans/workouts/{id}/progress."""

    completed_indexes: list[int] = Field(default_factory=list)


class PlanWorkoutResponse(CamelModel):
    """Workout or rest-day assignment for a single PlanDay."""

    id: str
    title: str
    focus: str
    duration_min: int
    is_rest_day: bool
    exercises: list[PlanExerciseResponse]
    completed_indexes: list[int]
    completed_at: datetime | None = None


class PlanDayResponse(CamelModel):
    """One day (Monday..Sunday) with meals, workout, and calorie validation metrics."""

    id: str
    day_name: str
    day_index: int
    meals: list[PlanMealResponse]
    workout: PlanWorkoutResponse
    total_kcal: float
    within_target: bool
    kcal_difference_percent: float


class WeeklyPlanResponse(CamelModel):
    """Full 7-day meal & workout plan matching /frontend/types/plan.ts WeeklyPlan."""

    id: str
    week_start: str
    status: PlanStatus
    goal: FitnessGoal
    daily_target_kcal: int
    source: Literal["llm", "fallback"]
    days: list[PlanDayResponse]
    created_at: datetime
