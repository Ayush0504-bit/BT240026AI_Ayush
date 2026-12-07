"""String enums matching the frontend TypeScript contracts in /frontend/types."""

from enum import StrEnum


class UserRole(StrEnum):
    USER = "user"
    ADMIN = "admin"


class Gender(StrEnum):
    MALE = "male"
    FEMALE = "female"
    OTHER = "other"


class ActivityLevel(StrEnum):
    SEDENTARY = "sedentary"
    LIGHT = "light"
    MODERATE = "moderate"
    ACTIVE = "active"
    VERY_ACTIVE = "very_active"


class FitnessGoal(StrEnum):
    LOSE = "lose"
    MAINTAIN = "maintain"
    GAIN = "gain"


class DietType(StrEnum):
    VEGETARIAN = "vegetarian"
    NON_VEG = "non_veg"
    VEGAN = "vegan"
    EGGETARIAN = "eggetarian"
    BALANCED = "balanced"
    KETO = "keto"
    HIGH_PROTEIN = "high_protein"


class MealType(StrEnum):
    BREAKFAST = "breakfast"
    LUNCH = "lunch"
    DINNER = "dinner"
    SNACK = "snack"


class UnitSystem(StrEnum):
    METRIC = "metric"
    IMPERIAL = "imperial"


class FoodSource(StrEnum):
    SEED = "seed"
    USDA = "usda"
    ADMIN = "admin"


class PlanStatus(StrEnum):
    ACTIVE = "active"
    ARCHIVED = "archived"


class ChatRole(StrEnum):
    USER = "user"
    ASSISTANT = "assistant"


class ChatFeedback(StrEnum):
    UP = "up"
    DOWN = "down"
