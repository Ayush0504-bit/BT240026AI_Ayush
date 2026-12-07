"""SQLAlchemy ORM models exported for Alembic metadata discovery and app imports."""

from app.models.coach import ChatMessage, KnowledgeChunk
from app.models.enums import (
    ActivityLevel,
    ChatFeedback,
    ChatRole,
    DietType,
    FitnessGoal,
    FoodSource,
    Gender,
    MealType,
    PlanStatus,
    UnitSystem,
    UserRole,
)
from app.models.food import Food
from app.models.meal import MealItem, MealLog
from app.models.plan import PlanDay, PlanMeal, WeeklyPlan, Workout
from app.models.tracking import ProgressEntry, WaterLog
from app.models.user import Profile, User

__all__ = [
    "ActivityLevel",
    "ChatFeedback",
    "ChatMessage",
    "ChatRole",
    "DietType",
    "FitnessGoal",
    "Food",
    "FoodSource",
    "Gender",
    "KnowledgeChunk",
    "MealItem",
    "MealLog",
    "MealType",
    "PlanDay",
    "PlanMeal",
    "PlanStatus",
    "Profile",
    "ProgressEntry",
    "UnitSystem",
    "User",
    "UserRole",
    "WaterLog",
    "WeeklyPlan",
    "Workout",
]
