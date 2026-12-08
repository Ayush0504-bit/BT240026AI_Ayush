"""Thin database repository helpers for MealLog and MealItem records."""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models import Food, MealLog


def get_food_by_id(db: Session, food_id: str) -> Food | None:
    """Fetch a Food row by UUID primary key."""
    return db.get(Food, food_id)


def get_meal_for_user(db: Session, *, meal_id: str, user_id: str) -> MealLog | None:
    """Fetch a MealLog owned by user_id with its child MealItems eager-loaded."""
    stmt = (
        select(MealLog)
        .options(selectinload(MealLog.items))
        .where(MealLog.id == meal_id, MealLog.user_id == user_id)
    )
    return db.scalar(stmt)


def list_meals_in_utc_range(
    db: Session,
    *,
    user_id: str,
    utc_start: datetime,
    utc_end: datetime,
) -> list[MealLog]:
    """List a user's MealLogs whose logged_at falls in [utc_start, utc_end)."""
    stmt = (
        select(MealLog)
        .options(selectinload(MealLog.items))
        .where(
            MealLog.user_id == user_id,
            MealLog.logged_at >= utc_start,
            MealLog.logged_at < utc_end,
        )
        .order_by(MealLog.logged_at.asc())
    )
    return list(db.scalars(stmt).all())


def list_meal_logged_at_for_user(
    db: Session,
    *,
    user_id: str,
    since_utc: datetime,
) -> list[datetime]:
    """Fetch only logged_at timestamps (no MealItem join) for lightweight streak checks."""
    stmt = (
        select(MealLog.logged_at)
        .where(MealLog.user_id == user_id, MealLog.logged_at >= since_utc)
        .order_by(MealLog.logged_at.desc())
    )
    return list(db.scalars(stmt).all())


def save_meal(db: Session, meal_log: MealLog) -> MealLog:
    """Persist a new or modified MealLog and refresh server state."""
    db.add(meal_log)
    db.commit()
    db.refresh(meal_log)
    return meal_log


def delete_meal_record(db: Session, meal_log: MealLog) -> None:
    """Delete a MealLog (cascading to MealItem children) and commit."""
    db.delete(meal_log)
    db.commit()
