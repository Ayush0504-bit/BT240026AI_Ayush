"""Food normalization, DB/trigram/USDA matching, and server-side portion calculation."""

import logging
import re

import httpx
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import Food, FoodSource
from app.repositories.food_repository import (
    create_food_entry,
    find_fuzzy_food_match,
    get_food_by_normalized_name,
    search_foods_by_query,
    trigram_similarity,
)
from app.schemas.food import CalculatedNutrition, FoodLookupItem

logger = logging.getLogger(__name__)

USDA_SEARCH_URL = "https://api.nal.usda.gov/fdc/v1/foods/search"

# Portion/filler words stripped during lookup normalization unless nothing else remains.
_FILLER_WORDS = frozenset(
    {
        "a",
        "an",
        "the",
        "of",
        "with",
        "bowl",
        "bowls",
        "plate",
        "plates",
        "cup",
        "cups",
        "piece",
        "pieces",
        "pc",
        "pcs",
        "slice",
        "slices",
        "serving",
        "servings",
        "tbsp",
        "tsp",
        "gram",
        "grams",
        "g",
        "ml",
    }
)


def _strip_punctuation(name: str) -> str:
    """Lowercase and replace non-alphanumeric runs with single spaces."""
    return re.sub(r"[^a-z0-9]+", " ", name.lower()).strip()


def normalize(name: str) -> str:
    """Normalize a food name by lowercasing and stripping punctuation and filler words."""
    basic = _strip_punctuation(name)
    if not basic:
        return ""

    tokens = [tok for tok in basic.split() if tok not in _FILLER_WORDS and not tok.isdigit()]
    return " ".join(tokens) if tokens else basic


def calculate_item(food: Food, grams: float) -> CalculatedNutrition:
    """Compute item calories and macros from per-100g DB values rounded to 1 decimal."""
    factor = max(0.0, grams) / 100.0
    return CalculatedNutrition(
        kcal=round(food.kcal_100g * factor, 1),
        protein=round(food.protein_100g * factor, 1),
        carbs=round(food.carbs_100g * factor, 1),
        fat=round(food.fat_100g * factor, 1),
    )


def _extract_usda_nutrients(food_payload: dict) -> tuple[float, float, float, float]:
    """Read kcal, protein, carbs, and fat per 100g from a USDA FoodData Central item."""
    kcal = 0.0
    protein = 0.0
    carbs = 0.0
    fat = 0.0

    for nutrient in food_payload.get("foodNutrients", []):
        nutrient_number = str(nutrient.get("nutrientNumber", ""))
        nutrient_name = str(nutrient.get("nutrientName", "")).lower()
        value = float(nutrient.get("value") or 0.0)

        if nutrient_number == "208" or (
            "energy" in nutrient_name and "kcal" in str(nutrient.get("unitName", "")).lower()
        ):
            kcal = value
        elif nutrient_number == "203" or nutrient_name == "protein":
            protein = value
        elif nutrient_number == "205" or nutrient_name.startswith("carbohydrate"):
            carbs = value
        elif nutrient_number == "204" or nutrient_name.startswith("total lipid"):
            fat = value

    return kcal, protein, carbs, fat


def _fetch_usda_food(
    query: str,
    *,
    api_key: str,
    transport: httpx.BaseTransport | None = None,
) -> dict | None:
    """Query USDA FoodData Central safely, returning the top food item or None."""
    try:
        with httpx.Client(timeout=5.0, transport=transport) as client:
            response = client.get(
                USDA_SEARCH_URL,
                params={
                    "query": query,
                    "pageSize": 5,
                    "api_key": api_key,
                },
            )
            response.raise_for_status()
            payload = response.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("USDA FoodData lookup failed for '%s': %s", query, exc)
        return None

    foods = payload.get("foods") if isinstance(payload, dict) else None
    if not isinstance(foods, list) or not foods:
        return None

    first = foods[0]
    return first if isinstance(first, dict) else None


def match_food(
    db: Session,
    name: str,
    *,
    trigram_threshold: float = 0.45,
    usda_transport: httpx.BaseTransport | None = None,
) -> Food | None:
    """Find a Food by exact normalized name, trigram similarity, then optional USDA cache."""
    normalized = normalize(name)
    basic = _strip_punctuation(name)
    if not normalized and not basic:
        return None

    # 1. Exact normalized match
    for candidate in dict.fromkeys(filter(None, (normalized, basic))):
        exact = get_food_by_normalized_name(db, candidate)
        if exact is not None:
            return exact

    # 2. Trigram fuzzy match
    fuzzy = find_fuzzy_food_match(db, normalized or basic, threshold=trigram_threshold)
    if fuzzy is not None:
        return fuzzy

    # 3. USDA FoodData Central fallback (only when configured)
    api_key = settings.USDA_API_KEY.strip()
    if not api_key:
        return None

    usda_item = _fetch_usda_food(name.strip(), api_key=api_key, transport=usda_transport)
    if usda_item is None:
        return None

    description = str(usda_item.get("description") or name.strip()).strip()
    kcal, protein, carbs, fat = _extract_usda_nutrients(usda_item)
    category = str(usda_item.get("foodCategory") or "USDA")
    description_norm = normalize(description)
    query_norm = normalized or basic
    target_norm = (
        description_norm
        if description_norm
        and trigram_similarity(query_norm, description_norm) >= trigram_threshold
        else query_norm
    )

    return create_food_entry(
        db,
        name=description,
        name_normalized=target_norm,
        category=category,
        source=FoodSource.USDA,
        kcal_100g=kcal,
        protein_100g=protein,
        carbs_100g=carbs,
        fat_100g=fat,
    )


def search_foods(
    db: Session,
    *,
    search: str = "",
    limit: int = 10,
) -> list[FoodLookupItem]:
    """Search the foods table and serialize per-100g nutrition values."""
    normalized = normalize(search)
    rows = search_foods_by_query(
        db,
        raw_query=search,
        normalized_query=normalized,
        limit=limit,
    )
    return [FoodLookupItem.model_validate(row) for row in rows]
