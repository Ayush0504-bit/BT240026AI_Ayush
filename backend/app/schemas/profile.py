"""Pydantic schemas for user profile retrieval and onboarding/settings updates."""

from datetime import datetime

from pydantic import Field, field_validator

from app.models import ActivityLevel, DietType, FitnessGoal, Gender, UnitSystem
from app.schemas.base import CamelModel


class ProfileUpsertRequest(CamelModel):
    """Payload accepted by PUT /profile matching /frontend/types/user.ts ProfileInput."""

    age: int = Field(ge=13, le=100)
    gender: Gender
    height_cm: float = Field(ge=100, le=250)
    weight_kg: float = Field(ge=30, le=300)
    goal_weight_kg: float | None = Field(default=None, ge=30, le=300)
    activity_level: ActivityLevel
    goal: FitnessGoal
    diet_type: DietType
    allergies: list[str] = Field(default_factory=list)
    units: UnitSystem | None = None
    timezone: str | None = Field(default=None, min_length=1, max_length=64)

    @field_validator("allergies")
    @classmethod
    def normalize_allergies(cls, value: list[str]) -> list[str]:
        """Trim whitespace, lowercase, drop empty strings, and dedupe preserving order."""
        seen: set[str] = set()
        cleaned: list[str] = []
        for item in value:
            normalized = item.strip().lower()
            if normalized and normalized not in seen:
                seen.add(normalized)
                cleaned.append(normalized)
        return cleaned

    @field_validator("timezone")
    @classmethod
    def strip_timezone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None


class ProfileResponse(CamelModel):
    """Full profile payload returned by GET /profile and PUT /profile."""

    user_id: str
    age: int
    gender: Gender
    height_cm: float
    weight_kg: float
    goal_weight_kg: float | None = None
    activity_level: ActivityLevel
    goal: FitnessGoal
    diet_type: DietType
    allergies: list[str]
    units: UnitSystem
    timezone: str
    target_kcal: int
    target_protein: int
    target_carbs: int
    target_fat: int
    bmr: int
    tdee: int
    calorie_floor_applied: bool
    updated_at: datetime
