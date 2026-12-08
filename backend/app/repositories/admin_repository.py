"""Thin database repository helpers for Admin analytics and food management."""

from datetime import datetime

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Food, MealLog, PlanStatus, User, WeeklyPlan


def fetch_admin_aggregate_counts(db: Session) -> dict[str, int | float]:
    """Compute core platform counts and meal calorie average via SQL aggregates."""
    total_users = int(db.scalar(select(func.count(User.id))) or 0)
    meals_logged = int(db.scalar(select(func.count(MealLog.id))) or 0)
    avg_kcal_raw = db.scalar(select(func.avg(MealLog.total_kcal)))
    avg_kcal_per_meal = round(float(avg_kcal_raw), 1) if avg_kcal_raw is not None else 0.0
    plans_generated = int(db.scalar(select(func.count(WeeklyPlan.id))) or 0)
    active_plans = int(
        db.scalar(select(func.count(WeeklyPlan.id)).where(WeeklyPlan.status == PlanStatus.ACTIVE))
        or 0
    )
    total_foods = int(db.scalar(select(func.count(Food.id))) or 0)

    return {
        "total_users": total_users,
        "meals_logged": meals_logged,
        "avg_kcal_per_meal": avg_kcal_per_meal,
        "plans_generated": plans_generated,
        "active_plans": active_plans,
        "total_foods": total_foods,
    }


def list_user_signup_timestamps_since(db: Session, *, since_utc: datetime) -> list[datetime]:
    """Fetch User.created_at values since `since_utc` for 14-day signup binning."""
    stmt = select(User.created_at).where(User.created_at >= since_utc)
    return list(db.scalars(stmt).all())


def search_foods_paginated(
    db: Session,
    *,
    search: str,
    page: int,
    page_size: int,
) -> tuple[list[Food], int]:
    """Return a paginated slice of Food rows and total matching row count."""
    base_filter = []
    trimmed = search.strip()
    if trimmed:
        pattern = f"%{trimmed}%"
        base_filter.append(
            or_(
                Food.name.ilike(pattern),
                Food.name_normalized.ilike(pattern),
                Food.category.ilike(pattern),
            )
        )

    total = int(db.scalar(select(func.count(Food.id)).where(*base_filter)) or 0)
    offset = (page - 1) * page_size
    rows = list(
        db.scalars(
            select(Food)
            .where(*base_filter)
            .order_by(Food.name.asc())
            .offset(offset)
            .limit(page_size)
        ).all()
    )
    return rows, total
