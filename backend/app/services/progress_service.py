"""Business logic for weight check-in upserts and range progress analytics."""

from collections import defaultdict
from datetime import date, timedelta
from zoneinfo import ZoneInfo

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.timezone import (
    get_day_utc_bounds,
    get_local_today,
    resolve_timezone,
    utc_to_local_date,
)
from app.models import ProgressEntry, User
from app.repositories.meal_repository import list_meal_logged_at_for_user
from app.repositories.progress_repository import (
    get_latest_weight_entry_date,
    get_weight_entry_for_date,
    list_completed_workout_timestamps,
    list_meal_summaries_in_utc_range,
    list_weight_entries_in_range,
)
from app.schemas.progress import (
    AddWeightRequest,
    DailyNutritionPointResponse,
    MacroSplitResponse,
    ProgressRange,
    ProgressResponse,
    ProgressStatsResponse,
    WeightEntryResponse,
    WeightPointResponse,
)
from app.services.summary import build_weekly_summary

_RANGE_DAYS: dict[ProgressRange, int] = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
}


def compute_best_streak(logged_dates: set[date]) -> int:
    """Return the longest consecutive calendar day run across `logged_dates`."""
    if not logged_dates:
        return 0
    sorted_days = sorted(logged_dates)
    best = 1
    current = 1
    for prev_day, next_day in zip(sorted_days, sorted_days[1:], strict=False):
        if (next_day - prev_day).days == 1:
            current += 1
            best = max(best, current)
        else:
            current = 1
    return best


def compute_current_streak(logged_dates: set[date], *, today_local: date) -> int:
    """Count consecutive days up to today_local present in `logged_dates`."""
    streak = 0
    cursor = today_local
    while cursor in logged_dates:
        streak += 1
        cursor -= timedelta(days=1)
    return streak


def _compute_macro_calorie_split(
    total_protein: float,
    total_carbs: float,
    total_fat: float,
) -> MacroSplitResponse:
    """Compute percentage calorie contribution (protein*4, carbs*4, fat*9)."""
    p_kcal = max(0.0, total_protein) * 4.0
    c_kcal = max(0.0, total_carbs) * 4.0
    f_kcal = max(0.0, total_fat) * 9.0
    grand_total = p_kcal + c_kcal + f_kcal
    if grand_total <= 0:
        return MacroSplitResponse(protein=0.0, carbs=0.0, fat=0.0)

    p_pct = round((p_kcal / grand_total) * 100.0, 1)
    f_pct = round((f_kcal / grand_total) * 100.0, 1)
    c_pct = round(max(0.0, 100.0 - p_pct - f_pct), 1)
    return MacroSplitResponse(protein=p_pct, carbs=c_pct, fat=f_pct)


def upsert_weight_entry(
    db: Session,
    user: User,
    payload: AddWeightRequest,
    *,
    header_timezone: str | None = None,
) -> WeightEntryResponse:
    """Insert or update one weight check-in per day, syncing profile.weight_kg if latest."""
    profile = user.profile
    tz = resolve_timezone(header_timezone, profile.timezone if profile else None)
    today_local = get_local_today(tz)
    entry_day = payload.date or today_local

    if entry_day > today_local:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail="Weight check-in date cannot be in the future.",
        )

    latest_before = get_latest_weight_entry_date(db, user_id=user.id)
    entry = get_weight_entry_for_date(db, user_id=user.id, entry_date=entry_day)
    clean_weight = round(payload.weight_kg, 1)
    clean_note = payload.note.strip() if payload.note and payload.note.strip() else None

    if entry is None:
        entry = ProgressEntry(
            user_id=user.id,
            weight_kg=clean_weight,
            entry_date=entry_day,
            note=clean_note,
        )
        db.add(entry)
    else:
        entry.weight_kg = clean_weight
        if "note" in payload.model_fields_set:
            entry.note = clean_note

    # Update profile.weight_kg when this entry is the latest check-in; keep targets unchanged.
    if profile is not None and (latest_before is None or entry_day >= latest_before):
        profile.weight_kg = clean_weight

    db.commit()
    db.refresh(entry)
    return WeightEntryResponse(
        id=entry.id,
        date=entry.entry_date.isoformat(),
        weight_kg=entry.weight_kg,
        note=entry.note,
    )


def get_progress_report(
    db: Session,
    user: User,
    *,
    range_str: ProgressRange = "30d",
    header_timezone: str | None = None,
) -> ProgressResponse:
    """Compute weights, zero-filled daily nutrition series, streaks, and summary text."""
    profile = user.profile
    tz: ZoneInfo = resolve_timezone(header_timezone, profile.timezone if profile else None)
    today_local = get_local_today(tz)
    total_days = _RANGE_DAYS[range_str]
    start_day = today_local - timedelta(days=total_days - 1)

    target_kcal = profile.target_kcal if profile else 2000
    target_protein = profile.target_protein if profile else 130
    goal_weight_kg = profile.goal_weight_kg if profile else None

    # 1. Weights in range
    weights_orm = list_weight_entries_in_range(
        db,
        user_id=user.id,
        start_date=start_day,
        end_date=today_local,
    )
    weight_entries = [
        WeightEntryResponse(
            id=w.id,
            date=w.entry_date.isoformat(),
            weight_kg=w.weight_kg,
            note=w.note,
        )
        for w in weights_orm
    ]
    weight_points = [
        WeightPointResponse(date=w.entry_date.isoformat(), weight_kg=w.weight_kg)
        for w in weights_orm
    ]

    starting_weight = (
        weights_orm[0].weight_kg if weights_orm else (profile.weight_kg if profile else 0.0)
    )
    current_weight = (
        weights_orm[-1].weight_kg if weights_orm else (profile.weight_kg if profile else 0.0)
    )
    weight_change_kg = (
        round(weights_orm[-1].weight_kg - weights_orm[0].weight_kg, 1)
        if len(weights_orm) >= 2
        else 0.0
    )

    # 2. Meals in range aggregated by local calendar date
    utc_start, _ = get_day_utc_bounds(start_day, tz)
    _, utc_end = get_day_utc_bounds(today_local, tz)
    meal_rows = list_meal_summaries_in_utc_range(
        db,
        user_id=user.id,
        utc_start=utc_start,
        utc_end=utc_end,
    )

    by_day: dict[date, dict[str, float]] = defaultdict(
        lambda: {"kcal": 0.0, "protein": 0.0, "carbs": 0.0, "fat": 0.0}
    )
    for logged_at, kcal, protein, carbs, fat in meal_rows:
        local_day = utc_to_local_date(logged_at, tz)
        bucket = by_day[local_day]
        bucket["kcal"] += kcal
        bucket["protein"] += protein
        bucket["carbs"] += carbs
        bucket["fat"] += fat

    daily_series: list[DailyNutritionPointResponse] = []
    min_on_target = target_kcal * 0.90
    max_on_target = target_kcal * 1.10
    days_on_target = 0
    protein_goal_days = 0
    sum_kcal = sum_protein = sum_carbs = sum_fat = 0.0
    logged_days_count = 0

    for offset in range(total_days):
        day = start_day + timedelta(days=offset)
        totals = by_day.get(day)
        if totals is not None and totals["kcal"] > 0:
            logged_days_count += 1
            day_kcal = round(totals["kcal"], 1)
            day_protein = round(totals["protein"], 1)
            day_carbs = round(totals["carbs"], 1)
            day_fat = round(totals["fat"], 1)
            if min_on_target <= day_kcal <= max_on_target:
                days_on_target += 1
            if day_protein >= target_protein * 0.9:
                protein_goal_days += 1
            sum_kcal += day_kcal
            sum_protein += day_protein
            sum_carbs += day_carbs
            sum_fat += day_fat
        else:
            day_kcal = day_protein = day_carbs = day_fat = 0.0

        daily_series.append(
            DailyNutritionPointResponse(
                date=day.isoformat(),
                consumed_kcal=day_kcal,
                kcal=day_kcal,
                target_kcal=target_kcal,
                protein=day_protein,
                carbs=day_carbs,
                fat=day_fat,
            )
        )

    avg_daily_kcal = round(sum_kcal / logged_days_count) if logged_days_count > 0 else 0
    macro_averages = (
        MacroSplitResponse(
            protein=round(sum_protein / logged_days_count, 1),
            carbs=round(sum_carbs / logged_days_count, 1),
            fat=round(sum_fat / logged_days_count, 1),
        )
        if logged_days_count > 0
        else MacroSplitResponse(protein=0.0, carbs=0.0, fat=0.0)
    )
    macro_calorie_split = _compute_macro_calorie_split(sum_protein, sum_carbs, sum_fat)

    # 3. Streaks & completed workouts
    all_timestamps = list_meal_logged_at_for_user(
        db,
        user_id=user.id,
        since_utc=utc_start - timedelta(days=365),
    )
    all_logged_dates = {utc_to_local_date(ts, tz) for ts in all_timestamps}
    range_logged_dates = {d for d in all_logged_dates if start_day <= d <= today_local}
    current_streak = compute_current_streak(all_logged_dates, today_local=today_local)
    best_streak = max(current_streak, compute_best_streak(range_logged_dates))

    workouts_completed = len(
        list_completed_workout_timestamps(
            db,
            user_id=user.id,
            utc_start=utc_start,
            utc_end=utc_end,
        )
    )

    summary_text = build_weekly_summary(
        avg_kcal=avg_daily_kcal,
        target_kcal=target_kcal,
        protein_goal_days=protein_goal_days,
        days_on_target=days_on_target,
        total_days=total_days,
        logged_days=logged_days_count,
        current_streak=current_streak,
        workouts_completed=workouts_completed,
        weight_change_kg=weight_change_kg,
    )

    return ProgressResponse(
        range=range_str,
        weight_entries=weight_entries,
        weights=weight_points,
        calorie_history=daily_series,
        daily=daily_series,
        starting_weight_kg=starting_weight,
        current_weight_kg=current_weight,
        goal_weight_kg=goal_weight_kg,
        weight_change_kg=weight_change_kg,
        target_kcal=target_kcal,
        avg_daily_kcal=avg_daily_kcal,
        macro_averages=macro_averages,
        macro_calorie_split=macro_calorie_split,
        days_on_target=days_on_target,
        total_days=total_days,
        current_streak=current_streak,
        best_streak=best_streak,
        workouts_completed=workouts_completed,
        stats=ProgressStatsResponse(
            avg_kcal=avg_daily_kcal,
            days_on_target=days_on_target,
            current_streak=current_streak,
            best_streak=best_streak,
            workouts_completed=workouts_completed,
            weight_change_kg=weight_change_kg,
        ),
        weekly_summary=summary_text,
        summary=summary_text,
    )
