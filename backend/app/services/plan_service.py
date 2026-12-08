"""Business logic for weekly plan creation, retrieval, meal swapping, and workouts."""

from datetime import UTC, datetime, timedelta
from typing import Any

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.timezone import get_local_today, resolve_timezone
from app.models import (
    DietType,
    FitnessGoal,
    MealType,
    PlanDay,
    PlanMeal,
    PlanStatus,
    User,
    WeeklyPlan,
    Workout,
)
from app.repositories.plan_repository import (
    archive_active_plans_for_user,
    get_active_plan_for_user,
    get_plan_meal_for_user,
    get_workout_for_user,
    save_weekly_plan,
)
from app.schemas.plan import (
    GeneratePlanRequest,
    PlanDayResponse,
    PlanExerciseResponse,
    PlanIngredientItemResponse,
    PlanMealResponse,
    PlanWorkoutResponse,
    WeeklyPlanResponse,
    WorkoutProgressRequest,
)
from app.services.llm import LLMClient
from app.services.plan_generator import (
    DAY_NAMES,
    GeneratedMeal,
    generate_swap_meal_data,
    generate_weekly_plan_data,
)


def _format_ingredient_labels(raw_items: list[dict[str, Any]]) -> list[str]:
    labels: list[str] = []
    for item in raw_items:
        if isinstance(item, dict):
            name = str(item.get("name", "")).strip()
            grams = item.get("grams")
            labels.append(f"{name} ({grams}g)" if grams is not None else name)
        else:
            labels.append(str(item))
    return labels


def _serialize_plan_meal(meal: PlanMeal) -> PlanMealResponse:
    raw_items = meal.items if isinstance(meal.items, list) else []
    parsed_items = [
        PlanIngredientItemResponse(
            food_id=item.get("foodId"),
            name=str(item.get("name", "")),
            grams=float(item.get("grams", 0.0)),
            kcal=float(item.get("kcal", 0.0)),
            protein=float(item.get("protein", 0.0)),
            carbs=float(item.get("carbs", 0.0)),
            fat=float(item.get("fat", 0.0)),
            confidence=float(item.get("confidence", 1.0)),
        )
        for item in raw_items
        if isinstance(item, dict)
    ]
    return PlanMealResponse(
        id=meal.id,
        meal_type=meal.meal_type,
        title=meal.title,
        description=meal.description,
        ingredients=_format_ingredient_labels(raw_items),
        items=parsed_items,
        kcal=round(meal.kcal, 1),
        protein=round(meal.protein, 1),
        carbs=round(meal.carbs, 1),
        fat=round(meal.fat, 1),
    )


def _serialize_workout(workout: Workout) -> PlanWorkoutResponse:
    exercises_raw = workout.exercises if isinstance(workout.exercises, list) else []
    exercises = [
        PlanExerciseResponse(
            name=str(ex.get("name", "")),
            sets=int(ex.get("sets", 3)),
            reps=str(ex.get("reps", "10")),
            rest_seconds=int(ex.get("restSeconds", ex.get("rest_seconds", 60))),
        )
        for ex in exercises_raw
        if isinstance(ex, dict)
    ]
    completed_indexes = [int(i) for i in (workout.completed_indexes or [])]
    return PlanWorkoutResponse(
        id=workout.id,
        title=workout.title,
        focus=workout.focus,
        duration_min=workout.duration_min,
        is_rest_day=workout.is_rest_day,
        exercises=exercises,
        completed_indexes=completed_indexes,
        completed_at=workout.completed_at,
    )


def _serialize_weekly_plan(plan: WeeklyPlan) -> WeeklyPlanResponse:
    snapshot = plan.targets_snapshot if isinstance(plan.targets_snapshot, dict) else {}
    daily_target_kcal = int(snapshot.get("targetKcal", 2000))
    raw_goal = str(snapshot.get("goal", FitnessGoal.MAINTAIN.value))
    goal = FitnessGoal(raw_goal)
    raw_source = str(snapshot.get("source", "fallback"))
    source = "llm" if raw_source == "llm" else "fallback"

    meal_order = {
        MealType.BREAKFAST: 0,
        MealType.LUNCH: 1,
        MealType.SNACK: 2,
        MealType.DINNER: 3,
    }

    sorted_days = sorted(plan.days, key=lambda d: d.day_index)
    day_responses: list[PlanDayResponse] = []

    for day in sorted_days:
        sorted_meals = sorted(day.meals, key=lambda m: meal_order.get(m.meal_type, 99))
        diff_pct = (
            round(((day.total_kcal - daily_target_kcal) / daily_target_kcal) * 100.0, 1)
            if daily_target_kcal > 0
            else 0.0
        )
        within_target = abs(diff_pct) <= 10.0

        workout_resp = (
            _serialize_workout(day.workout)
            if day.workout is not None
            else PlanWorkoutResponse(
                id="",
                title="Rest Day",
                focus="Recovery",
                duration_min=0,
                is_rest_day=True,
                exercises=[],
                completed_indexes=[],
                completed_at=None,
            )
        )
        day_responses.append(
            PlanDayResponse(
                id=day.id,
                day_name=DAY_NAMES[day.day_index],
                day_index=day.day_index,
                meals=[_serialize_plan_meal(meal) for meal in sorted_meals],
                workout=workout_resp,
                total_kcal=round(day.total_kcal, 1),
                within_target=within_target,
                kcal_difference_percent=diff_pct,
            )
        )

    return WeeklyPlanResponse(
        id=plan.id,
        week_start=plan.start_date.isoformat(),
        status=plan.status,
        goal=goal,
        daily_target_kcal=daily_target_kcal,
        source=source,
        days=day_responses,
        created_at=plan.created_at,
    )


def _meal_items_to_json(meal: GeneratedMeal) -> list[dict[str, Any]]:
    return [
        {
            "foodId": item.food_id,
            "name": item.name,
            "grams": item.grams,
            "kcal": item.kcal,
            "protein": item.protein,
            "carbs": item.carbs,
            "fat": item.fat,
            "confidence": item.confidence,
        }
        for item in meal.items
    ]


def generate_user_weekly_plan(
    db: Session,
    user: User,
    payload: GeneratePlanRequest,
    *,
    header_timezone: str | None = None,
    llm_client: LLMClient | None = None,
) -> WeeklyPlanResponse:
    """Archive any existing active plan, generate a validated 7-day plan, and save it."""
    profile = user.profile
    if profile is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Complete your profile onboarding before generating a plan.",
        )

    diet_type = payload.diet_type or profile.diet_type
    allergies = (
        [a.strip().lower() for a in payload.allergies if a.strip()]
        if payload.allergies is not None
        else list(profile.allergies or [])
    )

    generated = generate_weekly_plan_data(
        db,
        profile=profile,
        diet_type=diet_type,
        allergies=allergies,
        cuisine=payload.cuisine,
        workout_days=payload.workout_days,
        equipment=payload.equipment,
        llm_client=llm_client,
    )

    tz = resolve_timezone(header_timezone, profile.timezone)
    today_local = get_local_today(tz)
    monday_start = today_local - timedelta(days=today_local.weekday())

    archive_active_plans_for_user(db, user.id)

    orm_days: list[PlanDay] = []
    for day_data in generated.days:
        orm_meals = [
            PlanMeal(
                meal_type=meal.meal_type,
                title=meal.title,
                description=meal.description,
                items=_meal_items_to_json(meal),
                kcal=meal.kcal,
                protein=meal.protein,
                carbs=meal.carbs,
                fat=meal.fat,
            )
            for meal in day_data.meals
        ]
        w_data = day_data.workout
        orm_workout = Workout(
            title=w_data.title,
            focus=w_data.focus,
            duration_min=w_data.duration_min,
            is_rest_day=w_data.is_rest_day,
            exercises=w_data.exercises,
            completed_indexes=[],
            completed_at=None,
        )
        orm_days.append(
            PlanDay(
                day_index=day_data.day_index,
                total_kcal=day_data.total_kcal,
                meals=orm_meals,
                workout=orm_workout,
            )
        )

    weekly_plan = WeeklyPlan(
        user_id=user.id,
        start_date=monday_start,
        status=PlanStatus.ACTIVE,
        targets_snapshot={
            "targetKcal": profile.target_kcal,
            "targetProtein": profile.target_protein,
            "targetCarbs": profile.target_carbs,
            "targetFat": profile.target_fat,
            "goal": profile.goal.value,
            "dietType": diet_type.value,
            "allergies": allergies,
            "cuisine": payload.cuisine or "",
            "workoutDays": payload.workout_days,
            "equipment": payload.equipment,
            "source": generated.source,
        },
        days=orm_days,
    )

    saved = save_weekly_plan(db, weekly_plan)
    return _serialize_weekly_plan(saved)


def get_current_user_plan(db: Session, user: User) -> WeeklyPlanResponse:
    """Return the user's active WeeklyPlan or raise 404."""
    plan = get_active_plan_for_user(db, user.id)
    if plan is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No active weekly plan found.",
        )
    return _serialize_weekly_plan(plan)


def swap_user_plan_meal(
    db: Session,
    user: User,
    plan_meal_id: str,
    *,
    llm_client: LLMClient | None = None,
) -> PlanMealResponse:
    """Replace one planned meal with an alternative of the same type within +/-15% kcal."""
    found = get_plan_meal_for_user(db, plan_meal_id=plan_meal_id, user_id=user.id)
    if found is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Planned meal not found.",
        )

    plan_meal, plan_day, weekly_plan = found
    snapshot = (
        weekly_plan.targets_snapshot if isinstance(weekly_plan.targets_snapshot, dict) else {}
    )
    profile = user.profile
    raw_diet = snapshot.get("dietType") or (
        profile.diet_type.value if profile else DietType.BALANCED.value
    )
    diet_type = DietType(str(raw_diet))
    allergies = list(snapshot.get("allergies") or (profile.allergies if profile else []))
    cuisine = str(snapshot.get("cuisine") or "") or None

    replacement = generate_swap_meal_data(
        db,
        current_meal_title=plan_meal.title,
        meal_type=plan_meal.meal_type,
        target_kcal=plan_meal.kcal,
        diet_type=diet_type,
        allergies=allergies,
        cuisine=cuisine,
        llm_client=llm_client,
    )

    old_kcal = plan_meal.kcal
    plan_meal.title = replacement.title
    plan_meal.description = replacement.description
    plan_meal.items = _meal_items_to_json(replacement)
    plan_meal.kcal = replacement.kcal
    plan_meal.protein = replacement.protein
    plan_meal.carbs = replacement.carbs
    plan_meal.fat = replacement.fat
    plan_day.total_kcal = round(max(0.0, plan_day.total_kcal - old_kcal + replacement.kcal), 1)

    db.commit()
    db.refresh(plan_meal)
    return _serialize_plan_meal(plan_meal)


def update_user_workout_progress(
    db: Session,
    user: User,
    workout_id: str,
    payload: WorkoutProgressRequest,
) -> PlanWorkoutResponse:
    """Persist checked exercise indexes for a user's workout."""
    workout = get_workout_for_user(db, workout_id=workout_id, user_id=user.id)
    if workout is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found.",
        )

    max_index = len(workout.exercises or [])
    valid_indexes = sorted({idx for idx in payload.completed_indexes if 0 <= idx < max_index})
    workout.completed_indexes = valid_indexes
    db.commit()
    db.refresh(workout)
    return _serialize_workout(workout)


def complete_user_workout(
    db: Session,
    user: User,
    workout_id: str,
) -> PlanWorkoutResponse:
    """Mark a workout completed (idempotent if already completed)."""
    workout = get_workout_for_user(db, workout_id=workout_id, user_id=user.id)
    if workout is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workout not found.",
        )

    if workout.completed_at is None:
        workout.completed_at = datetime.now(UTC)
    exercise_count = len(workout.exercises or [])
    if exercise_count > 0 and not workout.completed_indexes:
        workout.completed_indexes = list(range(exercise_count))

    db.commit()
    db.refresh(workout)
    return _serialize_workout(workout)
