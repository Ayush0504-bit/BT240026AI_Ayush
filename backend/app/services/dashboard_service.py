"""Business logic for daily dashboard summary, streaks, and water tracking."""

from datetime import UTC, date, datetime, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.timezone import (
    get_day_utc_bounds,
    get_local_today,
    resolve_timezone,
    utc_to_local_date,
)
from app.models import MealType, Profile, User
from app.repositories.meal_repository import (
    list_meal_logged_at_for_user,
    list_meals_in_utc_range,
)
from app.repositories.plan_repository import get_today_workout_summary
from app.repositories.water_repository import (
    create_water_log,
    delete_water_log_record,
    get_water_log_for_user,
    sum_water_ml_in_range,
)
from app.schemas.dashboard import (
    DashboardTodayResponse,
    MacroProgressResponse,
    WaterCreateRequest,
    WaterDeleteResponse,
    WaterLogResponse,
)
from app.schemas.meal import MealLogResponse

DEFAULT_WATER_GOAL_ML = 2500
DEFAULT_TARGET_KCAL = 2000
DEFAULT_TARGET_PROTEIN = 130
DEFAULT_TARGET_CARBS = 220
DEFAULT_TARGET_FAT = 56


def compute_water_target_ml(profile: Profile | None) -> int:
    """Use 35 ml/kg when body weight is set in profile, otherwise default 2500 ml."""
    if profile is not None and profile.weight_kg > 0:
        return round(profile.weight_kg * 35)
    return DEFAULT_WATER_GOAL_ML


def calculate_streak_days(
    meal_timestamps: list[datetime],
    *,
    today_local: date,
    tz: ZoneInfo,
) -> int:
    """Count consecutive calendar days ending today that contain at least one meal."""
    logged_days = {utc_to_local_date(ts, tz) for ts in meal_timestamps}
    streak = 0
    cursor = today_local
    while cursor in logged_days:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _group_meals_by_type(
    meals: list[MealLogResponse],
) -> dict[MealType, list[MealLogResponse]]:
    """Group serialized meals cleanly under all four mealType slots."""
    grouped: dict[MealType, list[MealLogResponse]] = {
        MealType.BREAKFAST: [],
        MealType.LUNCH: [],
        MealType.SNACK: [],
        MealType.DINNER: [],
    }
    for meal in meals:
        grouped[meal.meal_type].append(meal)
    return grouped


def get_dashboard_today(
    db: Session,
    user: User,
    *,
    header_timezone: str | None = None,
) -> DashboardTodayResponse:
    """Build today's dashboard using timezone-aware UTC bounds and minimal SQL queries."""
    profile = user.profile
    tz = resolve_timezone(header_timezone, profile.timezone if profile else None)
    today_local = get_local_today(tz)
    utc_start, utc_end = get_day_utc_bounds(today_local, tz)

    target_kcal = profile.target_kcal if profile else DEFAULT_TARGET_KCAL
    target_protein = profile.target_protein if profile else DEFAULT_TARGET_PROTEIN
    target_carbs = profile.target_carbs if profile else DEFAULT_TARGET_CARBS
    target_fat = profile.target_fat if profile else DEFAULT_TARGET_FAT
    water_target_ml = compute_water_target_ml(profile)

    # 1. SQL aggregate for today's water intake
    water_ml = sum_water_ml_in_range(
        db,
        user_id=user.id,
        utc_start=utc_start,
        utc_end=utc_end,
    )

    # 2. Today's meals (selectinload loads items in <=1 batched query -> zero N+1)
    meals_orm = list_meals_in_utc_range(
        db,
        user_id=user.id,
        utc_start=utc_start,
        utc_end=utc_end,
    )
    meals_today = [MealLogResponse.from_meal_log(meal) for meal in meals_orm]
    meals_grouped = _group_meals_by_type(meals_today)

    consumed_kcal = round(sum(m.totals.kcal for m in meals_today), 1)
    consumed_protein = round(sum(m.totals.protein for m in meals_today), 1)
    consumed_carbs = round(sum(m.totals.carbs for m in meals_today), 1)
    consumed_fat = round(sum(m.totals.fat for m in meals_today), 1)
    remaining_kcal = round(target_kcal - consumed_kcal, 1)

    # 3. Lightweight timestamp-only query for streak computation
    streak_lookback = utc_start - timedelta(days=365)
    recent_timestamps = list_meal_logged_at_for_user(
        db,
        user_id=user.id,
        since_utc=streak_lookback,
    )
    streak_days = calculate_streak_days(
        recent_timestamps,
        today_local=today_local,
        tz=tz,
    )
    today_workout = get_today_workout_summary(
        db,
        user_id=user.id,
        day_index=today_local.weekday(),
    )

    return DashboardTodayResponse(
        user_name=user.name,
        date=today_local.isoformat(),
        target_kcal=target_kcal,
        consumed_kcal=consumed_kcal,
        remaining_kcal=remaining_kcal,
        over_target=consumed_kcal > target_kcal,
        protein=MacroProgressResponse(consumed=consumed_protein, target=target_protein),
        carbs=MacroProgressResponse(consumed=consumed_carbs, target=target_carbs),
        fat=MacroProgressResponse(consumed=consumed_fat, target=target_fat),
        water_ml=water_ml,
        water_target_ml=water_target_ml,
        meals_today=meals_today,
        meals_grouped=meals_grouped,
        streak_days=streak_days,
        today_workout_title=today_workout[0] if today_workout else None,
        today_workout_duration_min=today_workout[1] if today_workout else None,
    )


def add_water_entry(
    db: Session,
    user: User,
    payload: WaterCreateRequest,
    *,
    header_timezone: str | None = None,
) -> WaterLogResponse:
    """Log water intake and return the created ID plus updated daily total."""
    profile = user.profile
    tz = resolve_timezone(header_timezone, profile.timezone if profile else None)
    today_local = get_local_today(tz)
    utc_start, utc_end = get_day_utc_bounds(today_local, tz)

    entry = create_water_log(
        db,
        user_id=user.id,
        amount_ml=payload.amount_ml,
        logged_at=datetime.now(UTC),
    )
    total_ml = sum_water_ml_in_range(
        db,
        user_id=user.id,
        utc_start=utc_start,
        utc_end=utc_end,
    )
    return WaterLogResponse(id=entry.id, amount_ml=entry.amount_ml, total_ml=total_ml)


def remove_water_entry(
    db: Session,
    user: User,
    water_id: str,
    *,
    header_timezone: str | None = None,
) -> WaterDeleteResponse:
    """Delete a user's own water entry (404 otherwise) and return the new daily total."""
    entry = get_water_log_for_user(db, water_id=water_id, user_id=user.id)
    if entry is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Water entry not found.",
        )

    delete_water_log_record(db, entry)

    profile = user.profile
    tz = resolve_timezone(header_timezone, profile.timezone if profile else None)
    today_local = get_local_today(tz)
    utc_start, utc_end = get_day_utc_bounds(today_local, tz)
    total_ml = sum_water_ml_in_range(
        db,
        user_id=user.id,
        utc_start=utc_start,
        utc_end=utc_end,
    )
    return WaterDeleteResponse(detail="Water entry removed", total_ml=total_ml)
