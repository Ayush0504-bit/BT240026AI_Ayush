"""AI + deterministic fallback generator & validator for 7-day meal and workout plans."""

import json
import logging
import re
from dataclasses import dataclass
from typing import Any, Literal

from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models import DietType, MealType, Profile
from app.services.llm import LLMClient, LLMProviderError, get_llm_client
from app.services.nutrition_lookup import calculate_item, match_food

logger = logging.getLogger(__name__)

DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]

# Meal calorie budget share per daily slot so totals hit the user's daily target.
MEAL_SLOT_RATIOS: dict[MealType, float] = {
    MealType.BREAKFAST: 0.25,
    MealType.LUNCH: 0.35,
    MealType.SNACK: 0.12,
    MealType.DINNER: 0.28,
}

# Maps user allergy labels to ingredient keywords checked via whole-word regex.
ALLERGEN_KEYWORD_MAP: dict[str, tuple[str, ...]] = {
    "peanut": ("peanut", "peanuts", "groundnut", "groundnuts"),
    "peanuts": ("peanut", "peanuts", "groundnut", "groundnuts"),
    "dairy": (
        "dairy",
        "milk",
        "paneer",
        "curd",
        "dahi",
        "yogurt",
        "ghee",
        "butter",
        "cheese",
        "whey",
        "raita",
        "makhani",
    ),
    "milk": ("dairy", "milk", "paneer", "curd", "dahi", "yogurt", "ghee", "butter", "cheese"),
    "egg": ("egg", "eggs", "omelette", "bhurji"),
    "eggs": ("egg", "eggs", "omelette", "bhurji"),
    "soy": ("soy", "soya", "tofu", "edamame"),
    "soya": ("soy", "soya", "tofu"),
    "gluten": ("gluten", "wheat", "roti", "chapati", "paratha", "naan", "toast", "upma"),
    "wheat": ("wheat", "roti", "chapati", "paratha", "naan", "toast", "upma"),
    "nuts": ("almond", "almonds", "walnut", "walnuts", "cashew", "pistachio"),
    "tree nuts": ("almond", "almonds", "walnut", "walnuts", "cashew", "pistachio"),
    "fish": ("fish", "rohu", "salmon", "tuna", "prawn", "shrimp"),
    "seafood": ("fish", "rohu", "salmon", "tuna", "prawn", "shrimp"),
}

_MEAT_AND_FISH = ("chicken", "mutton", "lamb", "beef", "pork", "meat", "fish", "rohu", "salmon")
_EGG_WORDS = ("egg", "eggs", "omelette", "bhurji")
_DAIRY_AND_HONEY = (
    "milk",
    "paneer",
    "curd",
    "dahi",
    "yogurt",
    "ghee",
    "butter",
    "cheese",
    "whey",
    "raita",
    "makhani",
    "honey",
)


# ---- Pydantic schemas for parsing raw LLM output ----
class _LLMIngredient(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    grams: float = Field(gt=0, le=3000)


class _LLMPlanMeal(BaseModel):
    meal_type: MealType = Field(alias="mealType")
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=500)
    ingredients: list[_LLMIngredient] = Field(min_length=1)

    model_config = {"populate_by_name": True}


class _LLMExercise(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    sets: int = Field(ge=1, le=10)
    reps: str | int
    rest_seconds: int = Field(default=60, ge=0, le=300, alias="restSeconds")

    model_config = {"populate_by_name": True}


class _LLMWorkout(BaseModel):
    title: str = Field(min_length=2, max_length=200)
    focus: str = Field(default="Full Body", max_length=120)
    duration_min: int = Field(default=0, ge=0, le=180, alias="durationMin")
    is_rest_day: bool = Field(default=False, alias="isRestDay")
    exercises: list[_LLMExercise] = Field(default_factory=list)

    model_config = {"populate_by_name": True}


class _LLMPlanDay(BaseModel):
    day_index: int = Field(ge=0, le=6, alias="dayIndex")
    meals: list[_LLMPlanMeal] = Field(min_length=4, max_length=4)
    workout: _LLMWorkout

    model_config = {"populate_by_name": True}


class _LLMWeeklyPlan(BaseModel):
    days: list[_LLMPlanDay] = Field(min_length=7, max_length=7)


# ---- Resolved & verified plan dataclasses ----
@dataclass(slots=True)
class GeneratedIngredient:
    food_id: str | None
    name: str
    grams: float
    kcal: float
    protein: float
    carbs: float
    fat: float
    confidence: float
    matched: bool


@dataclass(slots=True)
class GeneratedMeal:
    meal_type: MealType
    title: str
    description: str
    items: list[GeneratedIngredient]
    kcal: float
    protein: float
    carbs: float
    fat: float


@dataclass(slots=True)
class GeneratedWorkout:
    title: str
    focus: str
    duration_min: int
    is_rest_day: bool
    exercises: list[dict[str, Any]]


@dataclass(slots=True)
class GeneratedDay:
    day_index: int
    meals: list[GeneratedMeal]
    workout: GeneratedWorkout
    total_kcal: float


@dataclass(slots=True)
class GeneratedWeeklyPlan:
    days: list[GeneratedDay]
    source: Literal["llm", "fallback"]


# ---- Deterministic fallback meal templates (every food exists in SEED_FOODS) ----
@dataclass(frozen=True, slots=True)
class _MealTemplate:
    meal_type: MealType
    title: str
    description: str
    ingredients: tuple[tuple[str, float], ...]
    diets: tuple[DietType, ...]


_ALL_DIETS = (
    DietType.NON_VEG,
    DietType.BALANCED,
    DietType.HIGH_PROTEIN,
    DietType.KETO,
    DietType.EGGETARIAN,
    DietType.VEGETARIAN,
    DietType.VEGAN,
)
_VEG_FRIENDLY = (
    DietType.NON_VEG,
    DietType.BALANCED,
    DietType.HIGH_PROTEIN,
    DietType.EGGETARIAN,
    DietType.VEGETARIAN,
)
_EGG_FRIENDLY = (
    DietType.NON_VEG,
    DietType.BALANCED,
    DietType.HIGH_PROTEIN,
    DietType.EGGETARIAN,
)
_MEAT_FRIENDLY = (DietType.NON_VEG, DietType.BALANCED, DietType.HIGH_PROTEIN)

_FALLBACK_TEMPLATES: tuple[_MealTemplate, ...] = (
    # Breakfasts
    _MealTemplate(
        MealType.BREAKFAST,
        "Moong Dal Chilla & Mint Curd",
        "Savory lentil pancakes served with cool curd.",
        (("Moong Dal Chilla", 180.0), ("Curd (Plain Dahi)", 120.0)),
        _VEG_FRIENDLY,
    ),
    _MealTemplate(
        MealType.BREAKFAST,
        "Idli & Vegetable Sambar",
        "Steamed rice-lentil cakes paired with hot drumstick sambar.",
        (("Idli", 180.0), ("Sambar", 200.0)),
        _ALL_DIETS,
    ),
    _MealTemplate(
        MealType.BREAKFAST,
        "Oatmeal & Banana Bowl",
        "Warm cooked oats topped with sliced banana and chia seeds.",
        (("Oatmeal (Cooked)", 260.0), ("Banana", 115.0), ("Chia Seeds", 15.0)),
        _ALL_DIETS,
    ),
    _MealTemplate(
        MealType.BREAKFAST,
        "Kanda Poha & Boiled Eggs",
        "Tempered flattened rice paired with boiled eggs.",
        (("Kanda Poha", 180.0), ("Boiled Egg", 100.0)),
        _EGG_FRIENDLY,
    ),
    _MealTemplate(
        MealType.BREAKFAST,
        "Besan Chilla & Guava",
        "Chickpea flour savory pancakes with fresh guava.",
        (("Besan Chilla", 160.0), ("Guava", 120.0)),
        _ALL_DIETS,
    ),
    # Lunches
    _MealTemplate(
        MealType.LUNCH,
        "Whole Wheat Roti, Dal Tadka & Paneer",
        "Whole wheat rotis with yellow dal tadka and palak paneer.",
        (("Roti (Whole Wheat)", 105.0), ("Dal Tadka", 200.0), ("Palak Paneer", 140.0)),
        _VEG_FRIENDLY,
    ),
    _MealTemplate(
        MealType.LUNCH,
        "Grilled Chicken Breast, Brown Rice & Salad",
        "Herb chicken breast with steamed brown rice and kachumber.",
        (
            ("Grilled Chicken Breast", 180.0),
            ("Cooked Brown Rice", 200.0),
            ("Kachumber Salad", 120.0),
        ),
        _MEAT_FRIENDLY,
    ),
    _MealTemplate(
        MealType.LUNCH,
        "Chole Masala & Basmati Rice",
        "Spiced chickpea curry served with steamed rice and kachumber.",
        (("Chole Masala", 240.0), ("Steamed Basmati Rice", 180.0), ("Kachumber Salad", 120.0)),
        _ALL_DIETS,
    ),
    _MealTemplate(
        MealType.LUNCH,
        "Tofu Stir Fry, Quinoa & Broccoli",
        "Sauteed firm tofu served over cooked quinoa and broccoli.",
        (("Tofu Stir Fry", 220.0), ("Cooked Quinoa", 200.0), ("Steamed Broccoli", 120.0)),
        _ALL_DIETS,
    ),
    # Snacks
    _MealTemplate(
        MealType.SNACK,
        "Roasted Chana & Apple",
        "Crunchy protein-rich roasted chana paired with sliced apple.",
        (("Roasted Chana", 40.0), ("Apple", 140.0)),
        _ALL_DIETS,
    ),
    _MealTemplate(
        MealType.SNACK,
        "Roasted Makhana & Orange",
        "Light roasted fox nuts paired with fresh orange.",
        (("Roasted Makhana (Fox Nuts)", 35.0), ("Orange", 140.0)),
        _ALL_DIETS,
    ),
    _MealTemplate(
        MealType.SNACK,
        "Greek Yogurt & Blueberries",
        "High-protein yogurt bowl topped with fresh blueberries.",
        (("Greek Yogurt (Plain)", 150.0), ("Blueberries", 80.0)),
        _VEG_FRIENDLY,
    ),
    # Dinners
    _MealTemplate(
        MealType.DINNER,
        "Rajma Masala & Brown Rice",
        "Comforting kidney bean curry paired with steamed brown rice.",
        (("Rajma Masala", 230.0), ("Cooked Brown Rice", 180.0)),
        _ALL_DIETS,
    ),
    _MealTemplate(
        MealType.DINNER,
        "Indian Chicken Curry & Roti",
        "Home-style chicken curry served with whole wheat rotis.",
        (("Indian Chicken Curry", 220.0), ("Roti (Whole Wheat)", 100.0)),
        _MEAT_FRIENDLY,
    ),
    _MealTemplate(
        MealType.DINNER,
        "Moong Dal Khichdi & Cucumber Raita",
        "Light lentil-rice khichdi balanced with cucumber raita.",
        (("Moong Dal Khichdi", 260.0), ("Cucumber Raita", 140.0)),
        _VEG_FRIENDLY,
    ),
    _MealTemplate(
        MealType.DINNER,
        "Moong Dal, Quinoa & Sweet Potato",
        "Warm yellow moong dal with quinoa and roasted sweet potato.",
        (("Moong Dal", 240.0), ("Cooked Quinoa", 150.0), ("Roasted Sweet Potato", 120.0)),
        _ALL_DIETS,
    ),
)

_WORKOUT_ROTATIONS: dict[str, list[tuple[str, str, int, list[dict[str, Any]]]]] = {
    "none": [
        (
            "Bodyweight Strength & Core",
            "Full Body",
            35,
            [
                {"name": "Push-Ups", "sets": 3, "reps": "10-12", "restSeconds": 60},
                {"name": "Bodyweight Squats", "sets": 3, "reps": "15", "restSeconds": 60},
                {"name": "Forearm Plank", "sets": 3, "reps": "45s", "restSeconds": 45},
            ],
        ),
        (
            "Cardio & Mobility Circuit",
            "Conditioning",
            30,
            [
                {"name": "Jumping Jacks", "sets": 3, "reps": "30s", "restSeconds": 30},
                {"name": "Reverse Lunges", "sets": 3, "reps": "12/leg", "restSeconds": 60},
                {"name": "Glute Bridges", "sets": 3, "reps": "15", "restSeconds": 45},
            ],
        ),
    ],
    "home": [
        (
            "Upper Body Dumbbell Push & Pull",
            "Upper Body",
            40,
            [
                {"name": "Dumbbell Floor Press", "sets": 3, "reps": "10-12", "restSeconds": 75},
                {"name": "One-Arm Dumbbell Row", "sets": 3, "reps": "12/arm", "restSeconds": 60},
                {"name": "Overhead Dumbbell Press", "sets": 3, "reps": "10", "restSeconds": 60},
            ],
        ),
        (
            "Lower Body & Core Strength",
            "Lower Body",
            40,
            [
                {"name": "Goblet Squats", "sets": 4, "reps": "12", "restSeconds": 75},
                {"name": "Dumbbell Romanian Deadlift", "sets": 3, "reps": "12", "restSeconds": 75},
                {"name": "Dead Bug Core Hold", "sets": 3, "reps": "12/side", "restSeconds": 45},
            ],
        ),
    ],
    "gym": [
        (
            "Upper Body Compound Strength",
            "Chest & Back",
            50,
            [
                {"name": "Barbell Bench Press", "sets": 4, "reps": "8-10", "restSeconds": 90},
                {"name": "Lat Pulldown", "sets": 3, "reps": "10-12", "restSeconds": 75},
                {"name": "Seated Cable Row", "sets": 3, "reps": "12", "restSeconds": 60},
            ],
        ),
        (
            "Lower Body & Posterior Chain",
            "Legs & Core",
            50,
            [
                {"name": "Barbell Back Squat", "sets": 4, "reps": "8", "restSeconds": 120},
                {"name": "Leg Press", "sets": 3, "reps": "12", "restSeconds": 75},
                {"name": "Hanging Knee Raises", "sets": 3, "reps": "12", "restSeconds": 45},
            ],
        ),
    ],
}


def _contains_keyword(text: str, keywords: set[str] | tuple[str, ...]) -> str | None:
    """Return the matched forbidden keyword using whole-word regex matching, else None."""
    lowered = text.lower()
    for kw in keywords:
        pattern = rf"\b{re.escape(kw.lower())}\b"
        if re.search(pattern, lowered):
            return kw
    return None


def expand_allergen_keywords(allergies: list[str]) -> set[str]:
    """Expand user allergy strings into searchable ingredient keywords."""
    expanded: set[str] = set()
    for allergy in allergies:
        clean = allergy.strip().lower()
        if not clean:
            continue
        expanded.add(clean)
        if clean.endswith("s") and len(clean) > 3:
            expanded.add(clean[:-1])
        for kw in ALLERGEN_KEYWORD_MAP.get(clean, ()):
            expanded.add(kw)
    return expanded


def _diet_forbidden_keywords(diet_type: DietType) -> tuple[str, ...]:
    if diet_type == DietType.VEGETARIAN:
        return _MEAT_AND_FISH + _EGG_WORDS
    if diet_type == DietType.VEGAN:
        return _MEAT_AND_FISH + _EGG_WORDS + _DAIRY_AND_HONEY
    if diet_type == DietType.EGGETARIAN:
        return _MEAT_AND_FISH
    return ()


def _violates_diet_or_allergens(
    *,
    texts: list[str],
    diet_type: DietType,
    allergen_keywords: set[str],
) -> str | None:
    """Check meal titles and ingredient names against diet rules and allergen keywords."""
    forbidden_diet = _diet_forbidden_keywords(diet_type)
    combined = " | ".join(texts)

    if forbidden_diet:
        matched_diet_word = _contains_keyword(combined, forbidden_diet)
        if matched_diet_word:
            return f"Diet rule ({diet_type.value}) violated by '{matched_diet_word}'"

    if allergen_keywords:
        matched_allergen = _contains_keyword(combined, allergen_keywords)
        if matched_allergen:
            return f"Allergen '{matched_allergen}' present"

    return None


def _resolve_meal_from_ingredients(
    db: Session,
    *,
    meal_type: MealType,
    title: str,
    description: str,
    ingredients: list[tuple[str, float]],
) -> tuple[GeneratedMeal, int]:
    """Resolve every ingredient via match_food and sum server-side macros."""
    resolved_items: list[GeneratedIngredient] = []
    unknown_count = 0
    kcal = protein = carbs = fat = 0.0

    for ing_name, grams in ingredients:
        food = match_food(db, ing_name)
        clean_grams = round(max(1.0, grams), 1)
        if food is None:
            unknown_count += 1
            resolved_items.append(
                GeneratedIngredient(
                    food_id=None,
                    name=ing_name.strip(),
                    grams=clean_grams,
                    kcal=0.0,
                    protein=0.0,
                    carbs=0.0,
                    fat=0.0,
                    confidence=0.45,
                    matched=False,
                )
            )
            continue

        calc = calculate_item(food, clean_grams)
        kcal = round(kcal + calc.kcal, 1)
        protein = round(protein + calc.protein, 1)
        carbs = round(carbs + calc.carbs, 1)
        fat = round(fat + calc.fat, 1)
        resolved_items.append(
            GeneratedIngredient(
                food_id=food.id,
                name=food.name,
                grams=clean_grams,
                kcal=calc.kcal,
                protein=calc.protein,
                carbs=calc.carbs,
                fat=calc.fat,
                confidence=0.95,
                matched=True,
            )
        )

    return (
        GeneratedMeal(
            meal_type=meal_type,
            title=title,
            description=description,
            items=resolved_items,
            kcal=kcal,
            protein=protein,
            carbs=carbs,
            fat=fat,
        ),
        unknown_count,
    )


def validate_generated_plan(
    plan_days: list[GeneratedDay],
    *,
    target_kcal: int,
    diet_type: DietType,
    allergies: list[str],
    unknown_ingredients: int,
    max_unknown_tolerance: int = 2,
) -> list[str]:
    """Validate calorie tolerance (+/-10%), diet rules, allergies, and unknown food count."""
    issues: list[str] = []
    if unknown_ingredients > max_unknown_tolerance:
        issues.append(
            f"Too many unrecognized ingredients ({unknown_ingredients} > {max_unknown_tolerance})"
        )

    allergen_keywords = expand_allergen_keywords(allergies)
    min_kcal = target_kcal * 0.90
    max_kcal = target_kcal * 1.10

    for day in plan_days:
        day_name = DAY_NAMES[day.day_index]
        if not (min_kcal <= day.total_kcal <= max_kcal):
            issues.append(
                f"{day_name} calories ({day.total_kcal} kcal) outside +/-10% of {target_kcal}"
            )

        meal_types_seen = {m.meal_type for m in day.meals}
        if meal_types_seen != set(MealType):
            issues.append(f"{day_name} missing one or more required meal types")

        for meal in day.meals:
            texts = [meal.title] + [item.name for item in meal.items]
            violation = _violates_diet_or_allergens(
                texts=texts,
                diet_type=diet_type,
                allergen_keywords=allergen_keywords,
            )
            if violation:
                issues.append(f"{day_name} {meal.meal_type.value}: {violation}")

    return issues


def _strip_markdown_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    match = re.match(r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE)
    return match.group(1).strip() if match else cleaned


def _build_plan_prompt(
    *,
    profile: Profile,
    diet_type: DietType,
    allergies: list[str],
    cuisine: str | None,
    workout_days: int,
    equipment: str,
    previous_issues: list[str],
) -> str:
    cuisine_text = cuisine.strip() if cuisine else "Balanced (including Indian & global staples)"
    allergies_text = ", ".join(allergies) if allergies else "None"
    retry_block = ""
    if previous_issues:
        bullets = "; ".join(previous_issues[:5])
        retry_block = f"IMPORTANT - Fix these errors from the previous draft: {bullets}. "

    return (
        f"{retry_block}"
        "Create a 7-day meal and workout plan as STRICT JSON ONLY (no markdown). "
        f"Daily targets: {profile.target_kcal} kcal "
        f"(P {profile.target_protein}g, C {profile.target_carbs}g, F {profile.target_fat}g). "
        f"Diet type: {diet_type.value}. Allergies to avoid strictly: {allergies_text}. "
        f"Cuisine preference: {cuisine_text}. "
        f"Schedule {workout_days} workout days and {7 - workout_days} rest days "
        f"using equipment={equipment}. Every dayIndex 0..6 must have 4 meals "
        "(breakfast, lunch, snack, dinner) with realistic single ingredient names "
        "and gram weights matching common whole/cooked foods. Omit kcal/macros.\n"
        'JSON schema: {"days":[{"dayIndex":0,"meals":[{"mealType":"breakfast","title":"...",'
        '"description":"...","ingredients":[{"name":"Idli","grams":180}]}],'
        '"workout":{"title":"...","focus":"...","durationMin":40,"isRestDay":false,'
        '"exercises":[{"name":"Squats","sets":3,"reps":"12","restSeconds":60}]}}]}'
    )


def _pick_workout_for_day(*, day_index: int, workout_days: int, equipment: str) -> GeneratedWorkout:
    # Spread rest days evenly across the 7-day week.
    active_slots = (
        set(range(workout_days))
        if workout_days == 7
        else {int(round(i * 7 / workout_days)) % 7 for i in range(workout_days)}
    )
    if len(active_slots) < workout_days:
        for idx in range(7):
            if idx not in active_slots:
                active_slots.add(idx)
            if len(active_slots) == workout_days:
                break

    if day_index not in active_slots:
        return GeneratedWorkout(
            title="Active Recovery & Stretching",
            focus="Mobility & Rest",
            duration_min=0,
            is_rest_day=True,
            exercises=[],
        )

    templates = _WORKOUT_ROTATIONS.get(equipment, _WORKOUT_ROTATIONS["home"])
    title, focus, duration_min, exercises = templates[day_index % len(templates)]
    return GeneratedWorkout(
        title=title,
        focus=focus,
        duration_min=duration_min,
        is_rest_day=False,
        exercises=list(exercises),
    )


def _pick_eligible_templates(
    *,
    meal_type: MealType,
    diet_type: DietType,
    allergies: list[str],
) -> list[_MealTemplate]:
    allergen_keywords = expand_allergen_keywords(allergies)
    candidates: list[_MealTemplate] = []
    for tpl in _FALLBACK_TEMPLATES:
        if tpl.meal_type != meal_type or diet_type not in tpl.diets:
            continue
        texts = [tpl.title] + [name for name, _ in tpl.ingredients]
        if _violates_diet_or_allergens(
            texts=texts,
            diet_type=diet_type,
            allergen_keywords=allergen_keywords,
        ):
            continue
        candidates.append(tpl)
    return candidates


def build_scaled_meal_from_template(
    db: Session,
    tpl: _MealTemplate,
    *,
    slot_target_kcal: float,
) -> GeneratedMeal:
    """Resolve template ingredients in DB and scale grams proportionally to target kcal."""
    base_meal, _ = _resolve_meal_from_ingredients(
        db,
        meal_type=tpl.meal_type,
        title=tpl.title,
        description=tpl.description,
        ingredients=list(tpl.ingredients),
    )
    scale = (slot_target_kcal / base_meal.kcal) if base_meal.kcal > 0 else 1.0
    scale = max(0.3, min(3.5, scale))
    scaled_ingredients = [(item.name, round(item.grams * scale, 1)) for item in base_meal.items]
    scaled_meal, _ = _resolve_meal_from_ingredients(
        db,
        meal_type=tpl.meal_type,
        title=tpl.title,
        description=tpl.description,
        ingredients=scaled_ingredients,
    )
    return scaled_meal


def build_fallback_weekly_plan(
    db: Session,
    *,
    target_kcal: int,
    diet_type: DietType,
    allergies: list[str],
    workout_days: int,
    equipment: str,
) -> GeneratedWeeklyPlan:
    """Build a deterministic 7-day plan from DB foods meeting target kcal, diet, and allergies."""
    days: list[GeneratedDay] = []
    by_type = {
        meal_type: _pick_eligible_templates(
            meal_type=meal_type,
            diet_type=diet_type,
            allergies=allergies,
        )
        for meal_type in MealType
    }

    # Ultra-safe rice+dal+fruit emergency fallback if user listed many strict allergies
    emergency_specs: dict[MealType, tuple[str, str, tuple[tuple[str, float], ...]]] = {
        MealType.BREAKFAST: ("Steamed Idli", "Steamed rice-lentil cakes.", (("Idli", 180.0),)),
        MealType.LUNCH: (
            "Steamed Basmati Rice & Moong Dal",
            "Light dal-rice bowl.",
            (("Steamed Basmati Rice", 200.0), ("Moong Dal", 200.0)),
        ),
        MealType.SNACK: (
            "Fresh Apple & Banana",
            "Simple fruit snack.",
            (("Apple", 150.0), ("Banana", 115.0)),
        ),
        MealType.DINNER: (
            "Roasted Sweet Potato & Broccoli",
            "Light balanced dinner.",
            (("Roasted Sweet Potato", 220.0), ("Steamed Broccoli", 150.0)),
        ),
    }

    for day_idx in range(7):
        day_meals: list[GeneratedMeal] = []
        day_kcal = 0.0

        for meal_type, ratio in MEAL_SLOT_RATIOS.items():
            slot_kcal = target_kcal * ratio
            pool = by_type[meal_type]
            if pool:
                tpl = pool[(day_idx + len(day_meals)) % len(pool)]
            else:
                e_title, e_desc, e_ings = emergency_specs[meal_type]
                tpl = _MealTemplate(meal_type, e_title, e_desc, e_ings, _ALL_DIETS)
            meal = build_scaled_meal_from_template(db, tpl, slot_target_kcal=slot_kcal)
            day_meals.append(meal)
            day_kcal = round(day_kcal + meal.kcal, 1)

        workout = _pick_workout_for_day(
            day_index=day_idx,
            workout_days=workout_days,
            equipment=equipment,
        )
        days.append(
            GeneratedDay(
                day_index=day_idx,
                meals=day_meals,
                workout=workout,
                total_kcal=day_kcal,
            )
        )

    return GeneratedWeeklyPlan(days=days, source="fallback")


def generate_weekly_plan_data(
    db: Session,
    *,
    profile: Profile,
    diet_type: DietType,
    allergies: list[str],
    cuisine: str | None = None,
    workout_days: int = 4,
    equipment: str = "home",
    llm_client: LLMClient | None = None,
) -> GeneratedWeeklyPlan:
    """Try LLM plan generation (up to 2 retries on validation failure), else fallback."""
    use_mock = llm_client is None and settings.LLM_PROVIDER.strip().lower() == "mock"
    if not use_mock:
        client = llm_client or get_llm_client()
        previous_issues: list[str] = []

        for attempt in range(3):  # Initial attempt + up to 2 regenerations
            prompt = _build_plan_prompt(
                profile=profile,
                diet_type=diet_type,
                allergies=allergies,
                cuisine=cuisine,
                workout_days=workout_days,
                equipment=equipment,
                previous_issues=previous_issues,
            )
            try:
                raw = client.generate_json(prompt)
                parsed = _LLMWeeklyPlan.model_validate(json.loads(_strip_markdown_fences(raw)))
            except (LLMProviderError, ValueError, json.JSONDecodeError, ValidationError) as exc:
                previous_issues = [f"Malformed JSON or schema error ({type(exc).__name__})"]
                logger.warning("Plan LLM attempt %d failed parsing: %s", attempt + 1, exc)
                continue

            unknown_total = 0
            resolved_days: list[GeneratedDay] = []
            for day_raw in sorted(parsed.days, key=lambda d: d.day_index):
                resolved_meals: list[GeneratedMeal] = []
                day_kcal = 0.0
                for meal_raw in day_raw.meals:
                    meal, unknown_cnt = _resolve_meal_from_ingredients(
                        db,
                        meal_type=meal_raw.meal_type,
                        title=meal_raw.title.strip(),
                        description=meal_raw.description.strip(),
                        ingredients=[(ing.name, ing.grams) for ing in meal_raw.ingredients],
                    )
                    unknown_total += unknown_cnt
                    resolved_meals.append(meal)
                    day_kcal = round(day_kcal + meal.kcal, 1)

                w = day_raw.workout
                resolved_days.append(
                    GeneratedDay(
                        day_index=day_raw.day_index,
                        meals=resolved_meals,
                        workout=GeneratedWorkout(
                            title=w.title.strip(),
                            focus=w.focus.strip(),
                            duration_min=w.duration_min,
                            is_rest_day=w.is_rest_day,
                            exercises=[ex.model_dump(by_alias=True) for ex in w.exercises],
                        ),
                        total_kcal=day_kcal,
                    )
                )

            issues = validate_generated_plan(
                resolved_days,
                target_kcal=profile.target_kcal,
                diet_type=diet_type,
                allergies=allergies,
                unknown_ingredients=unknown_total,
            )
            if not issues:
                return GeneratedWeeklyPlan(days=resolved_days, source="llm")

            previous_issues = issues
            logger.warning("Plan LLM attempt %d failed validation: %s", attempt + 1, issues)

    return build_fallback_weekly_plan(
        db,
        target_kcal=profile.target_kcal,
        diet_type=diet_type,
        allergies=allergies,
        workout_days=workout_days,
        equipment=equipment,
    )


def generate_swap_meal_data(
    db: Session,
    *,
    current_meal_title: str,
    meal_type: MealType,
    target_kcal: float,
    diet_type: DietType,
    allergies: list[str],
    cuisine: str | None = None,
    llm_client: LLMClient | None = None,
) -> GeneratedMeal:
    """Generate a replacement meal of the same mealType within +/-15% kcal."""
    allergen_keywords = expand_allergen_keywords(allergies)
    min_kcal = target_kcal * 0.85
    max_kcal = target_kcal * 1.15

    use_mock = llm_client is None and settings.LLM_PROVIDER.strip().lower() == "mock"
    if not use_mock:
        client = llm_client or get_llm_client()
        prompt = (
            f"Suggest ONE alternative {meal_type.value} meal not named '{current_meal_title}'. "
            f"Target around {round(target_kcal)} kcal. Diet: {diet_type.value}. "
            f"Avoid allergies: {', '.join(allergies) or 'None'}. "
            f"Cuisine: {cuisine or 'Any'}. "
            'Return JSON ONLY: {"mealType":"'
            f'{meal_type.value}","title":"...","description":"...",'
            '"ingredients":[{"name":"...","grams":150}]}'
        )
        try:
            raw = client.generate_json(prompt)
            parsed = _LLMPlanMeal.model_validate(json.loads(_strip_markdown_fences(raw)))
            candidate, unknown_cnt = _resolve_meal_from_ingredients(
                db,
                meal_type=meal_type,
                title=parsed.title.strip(),
                description=parsed.description.strip(),
                ingredients=[(ing.name, ing.grams) for ing in parsed.ingredients],
            )
            violation = _violates_diet_or_allergens(
                texts=[candidate.title] + [i.name for i in candidate.items],
                diet_type=diet_type,
                allergen_keywords=allergen_keywords,
            )
            if (
                unknown_cnt == 0
                and violation is None
                and candidate.title.lower() != current_meal_title.strip().lower()
                and min_kcal <= candidate.kcal <= max_kcal
            ):
                return candidate
        except (LLMProviderError, ValueError, json.JSONDecodeError, ValidationError) as exc:
            logger.warning("Swap LLM fallback triggered: %s", exc)

    pool = _pick_eligible_templates(
        meal_type=meal_type,
        diet_type=diet_type,
        allergies=allergies,
    )
    alternatives = [t for t in pool if t.title.lower() != current_meal_title.strip().lower()]
    chosen = alternatives[0] if alternatives else (pool[0] if pool else _FALLBACK_TEMPLATES[0])
    return build_scaled_meal_from_template(db, chosen, slot_target_kcal=max(100.0, target_kcal))
