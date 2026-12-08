"""Thin database repository helpers for WeeklyPlan, PlanDay, PlanMeal, and Workout."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.models import PlanDay, PlanMeal, PlanStatus, WeeklyPlan, Workout


def archive_active_plans_for_user(db: Session, user_id: str) -> None:
    """Mark all currently active weekly plans for a user as archived."""
    stmt = (
        update(WeeklyPlan)
        .where(WeeklyPlan.user_id == user_id, WeeklyPlan.status == PlanStatus.ACTIVE)
        .values(status=PlanStatus.ARCHIVED)
    )
    db.execute(stmt)


def get_active_plan_for_user(db: Session, user_id: str) -> WeeklyPlan | None:
    """Load the user's latest active WeeklyPlan with days, meals, and workouts."""
    stmt = (
        select(WeeklyPlan)
        .options(
            selectinload(WeeklyPlan.days).selectinload(PlanDay.meals),
            selectinload(WeeklyPlan.days).selectinload(PlanDay.workout),
        )
        .where(WeeklyPlan.user_id == user_id, WeeklyPlan.status == PlanStatus.ACTIVE)
        .order_by(WeeklyPlan.created_at.desc())
        .limit(1)
    )
    return db.scalar(stmt)


def save_weekly_plan(db: Session, plan: WeeklyPlan) -> WeeklyPlan:
    """Persist a new WeeklyPlan graph and reload its children cleanly."""
    db.add(plan)
    db.commit()
    loaded = get_active_plan_for_user(db, plan.user_id)
    return loaded if loaded is not None else plan


def get_plan_meal_for_user(
    db: Session,
    *,
    plan_meal_id: str,
    user_id: str,
) -> tuple[PlanMeal, PlanDay, WeeklyPlan] | None:
    """Fetch a PlanMeal together with its parent PlanDay and WeeklyPlan if owned by user."""
    stmt = (
        select(PlanMeal, PlanDay, WeeklyPlan)
        .join(PlanDay, PlanMeal.plan_day_id == PlanDay.id)
        .join(WeeklyPlan, PlanDay.plan_id == WeeklyPlan.id)
        .where(PlanMeal.id == plan_meal_id, WeeklyPlan.user_id == user_id)
    )
    row = db.execute(stmt).first()
    if row is None:
        return None
    return row[0], row[1], row[2]


def get_workout_for_user(
    db: Session,
    *,
    workout_id: str,
    user_id: str,
) -> Workout | None:
    """Fetch a Workout owned by user_id (None for missing or other users)."""
    stmt = (
        select(Workout)
        .join(PlanDay, Workout.plan_day_id == PlanDay.id)
        .join(WeeklyPlan, PlanDay.plan_id == WeeklyPlan.id)
        .where(Workout.id == workout_id, WeeklyPlan.user_id == user_id)
    )
    return db.scalar(stmt)


def get_today_workout_summary(
    db: Session,
    *,
    user_id: str,
    day_index: int,
) -> tuple[str, int] | None:
    """Return (title, duration_min) for today's active workout without loading all meals."""
    stmt = (
        select(Workout.title, Workout.duration_min)
        .join(PlanDay, Workout.plan_day_id == PlanDay.id)
        .join(WeeklyPlan, PlanDay.plan_id == WeeklyPlan.id)
        .where(
            WeeklyPlan.user_id == user_id,
            WeeklyPlan.status == PlanStatus.ACTIVE,
            PlanDay.day_index == day_index,
        )
        .limit(1)
    )
    row = db.execute(stmt).first()
    if row is None:
        return None
    return str(row[0]), int(row[1])
