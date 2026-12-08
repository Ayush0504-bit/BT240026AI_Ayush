"""Thin database repository helpers for weight entries and progress analytics."""

from datetime import date, datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import MealLog, PlanDay, ProgressEntry, WeeklyPlan, Workout


def get_weight_entry_for_date(
    db: Session,
    *,
    user_id: str,
    entry_date: date,
) -> ProgressEntry | None:
    """Fetch an existing weight check-in for (user_id, entry_date) if present."""
    stmt = select(ProgressEntry).where(
        ProgressEntry.user_id == user_id,
        ProgressEntry.entry_date == entry_date,
    )
    return db.scalar(stmt)


def get_latest_weight_entry_date(db: Session, *, user_id: str) -> date | None:
    """Return the most recent entry_date recorded by a user, or None."""
    stmt = select(func.max(ProgressEntry.entry_date)).where(ProgressEntry.user_id == user_id)
    return db.scalar(stmt)


def list_weight_entries_in_range(
    db: Session,
    *,
    user_id: str,
    start_date: date,
    end_date: date,
) -> list[ProgressEntry]:
    """List a user's weight entries within [start_date, end_date] ordered chronologically."""
    stmt = (
        select(ProgressEntry)
        .where(
            ProgressEntry.user_id == user_id,
            ProgressEntry.entry_date >= start_date,
            ProgressEntry.entry_date <= end_date,
        )
        .order_by(ProgressEntry.entry_date.asc())
    )
    return list(db.scalars(stmt).all())


def list_meal_summaries_in_utc_range(
    db: Session,
    *,
    user_id: str,
    utc_start: datetime,
    utc_end: datetime,
) -> list[tuple[datetime, float, float, float, float]]:
    """Fetch (logged_at, kcal, protein, carbs, fat) columns without loading MealItems."""
    stmt = (
        select(
            MealLog.logged_at,
            MealLog.total_kcal,
            MealLog.total_protein,
            MealLog.total_carbs,
            MealLog.total_fat,
        )
        .where(
            MealLog.user_id == user_id,
            MealLog.logged_at >= utc_start,
            MealLog.logged_at < utc_end,
        )
        .order_by(MealLog.logged_at.asc())
    )
    return [tuple(row) for row in db.execute(stmt).all()]


def list_completed_workout_timestamps(
    db: Session,
    *,
    user_id: str,
    utc_start: datetime,
    utc_end: datetime,
) -> list[datetime]:
    """Return completed_at timestamps for workouts completed by user_id in [utc_start, utc_end)."""
    stmt = (
        select(Workout.completed_at)
        .join(PlanDay, Workout.plan_day_id == PlanDay.id)
        .join(WeeklyPlan, PlanDay.plan_id == WeeklyPlan.id)
        .where(
            WeeklyPlan.user_id == user_id,
            Workout.completed_at.is_not(None),
            Workout.completed_at >= utc_start,
            Workout.completed_at < utc_end,
        )
    )
    return [dt for dt in db.scalars(stmt).all() if dt is not None]
