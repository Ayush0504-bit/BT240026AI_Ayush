"""Pure nutrition target calculations matching /frontend/lib/nutrition.ts."""

import math
from dataclasses import dataclass

from app.models import ActivityLevel, FitnessGoal, Gender

# Physical Activity Level (PAL) multipliers for TDEE estimation.
ACTIVITY_FACTORS: dict[ActivityLevel, float] = {
    ActivityLevel.SEDENTARY: 1.2,
    ActivityLevel.LIGHT: 1.375,
    ActivityLevel.MODERATE: 1.55,
    ActivityLevel.ACTIVE: 1.725,
    ActivityLevel.VERY_ACTIVE: 1.9,
}

# Daily calorie adjustments applied on top of TDEE per fitness goal.
GOAL_CALORIE_OFFSETS: dict[FitnessGoal, int] = {
    FitnessGoal.LOSE: -450,
    FitnessGoal.MAINTAIN: 0,
    FitnessGoal.GAIN: 300,
}

# Safe minimum daily calorie floors by gender.
CALORIE_FLOORS: dict[Gender, int] = {
    Gender.FEMALE: 1200,
    Gender.MALE: 1500,
    Gender.OTHER: 1350,
}


@dataclass(frozen=True, slots=True)
class MacroTargets:
    """Daily macronutrient gram targets."""

    protein: int
    carbs: int
    fat: int


@dataclass(frozen=True, slots=True)
class NutritionTargetsResult:
    """Full daily calorie and macro calculation output including floor status."""

    bmr: int
    tdee: int
    target_kcal: int
    protein: int
    carbs: int
    fat: int
    calorie_floor_applied: bool


def _round_half_up(value: float) -> int:
    """Round using JS Math.round() semantics (half-up) instead of Python banker's rounding."""
    return int(math.floor(value + 0.5))


def calculate_bmr(*, weight_kg: float, height_cm: float, age: int, gender: Gender) -> int:
    """Calculate Basal Metabolic Rate (BMR) via the Mifflin-St Jeor equation."""
    base = (10 * weight_kg) + (6.25 * height_cm) - (5 * age)
    if gender == Gender.MALE:
        gender_offset = 5
    elif gender == Gender.FEMALE:
        gender_offset = -161
    else:
        gender_offset = -78

    return _round_half_up(base + gender_offset)


def calculate_tdee(bmr: int, activity_level: ActivityLevel) -> int:
    """Multiply BMR by activity factor to estimate Total Daily Energy Expenditure."""
    return _round_half_up(bmr * ACTIVITY_FACTORS[activity_level])


def apply_goal(tdee: int, goal: FitnessGoal) -> int:
    """Adjust TDEE for weight loss (-450), maintenance (0), or muscle gain (+300)."""
    return _round_half_up(tdee + GOAL_CALORIE_OFFSETS[goal])


def enforce_calorie_floor(calories: int, gender: Gender) -> tuple[int, bool]:
    """Clamp daily calories at the safe gender floor and report whether it triggered."""
    floor = CALORIE_FLOORS[gender]
    rounded = _round_half_up(calories)
    if rounded < floor:
        return floor, True
    return rounded, False


def split_macros(target_kcal: int, weight_kg: float) -> MacroTargets:
    """Split daily calories into protein (1.8 g/kg), fat (25% kcal), and carbs (remainder)."""
    protein = max(0, _round_half_up(weight_kg * 1.8))
    protein_kcal = protein * 4

    fat = max(0, _round_half_up((target_kcal * 0.25) / 9))
    fat_kcal = fat * 9

    remaining_kcal = max(0, target_kcal - protein_kcal - fat_kcal)
    carbs = _round_half_up(remaining_kcal / 4)

    return MacroTargets(protein=protein, carbs=carbs, fat=fat)


def compute_nutrition_targets(
    *,
    age: int,
    gender: Gender,
    height_cm: float,
    weight_kg: float,
    activity_level: ActivityLevel,
    goal: FitnessGoal,
) -> NutritionTargetsResult:
    """Run the full Mifflin-St Jeor -> TDEE -> goal -> floor -> macro pipeline."""
    bmr = calculate_bmr(
        weight_kg=weight_kg,
        height_cm=height_cm,
        age=age,
        gender=gender,
    )
    tdee = calculate_tdee(bmr, activity_level)
    adjusted = apply_goal(tdee, goal)
    target_kcal, calorie_floor_applied = enforce_calorie_floor(adjusted, gender)
    macros = split_macros(target_kcal, weight_kg)

    return NutritionTargetsResult(
        bmr=bmr,
        tdee=tdee,
        target_kcal=target_kcal,
        protein=macros.protein,
        carbs=macros.carbs,
        fat=macros.fat,
        calorie_floor_applied=calorie_floor_applied,
    )
