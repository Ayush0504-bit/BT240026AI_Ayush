"""Pydantic schemas for food search and portion nutrition calculation."""

from pydantic import AliasChoices, Field

from app.models import FoodSource
from app.schemas.base import CamelModel


class FoodLookupItem(CamelModel):
    """Per-100g food record returned by GET /foods."""

    id: str
    name: str
    category: str
    source: FoodSource
    kcal100g: float = Field(
        validation_alias=AliasChoices("kcal_100g", "kcal100g"),
        serialization_alias="kcal100g",
    )
    protein100g: float = Field(
        validation_alias=AliasChoices("protein_100g", "protein100g"),
        serialization_alias="protein100g",
    )
    carbs100g: float = Field(
        validation_alias=AliasChoices("carbs_100g", "carbs100g"),
        serialization_alias="carbs100g",
    )
    fat100g: float = Field(
        validation_alias=AliasChoices("fat_100g", "fat100g"),
        serialization_alias="fat100g",
    )
    default_serving_grams: float


class CalculatedNutrition(CamelModel):
    """Portion nutrition computed strictly as per_100g * grams / 100."""

    kcal: float
    protein: float
    carbs: float
    fat: float
