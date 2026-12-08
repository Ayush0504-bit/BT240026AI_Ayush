"""Thin database repository helpers for water intake logs."""

from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import WaterLog


def create_water_log(
    db: Session,
    *,
    user_id: str,
    amount_ml: int,
    logged_at: datetime,
) -> WaterLog:
    """Insert and commit a single water intake entry."""
    entry = WaterLog(user_id=user_id, amount_ml=amount_ml, logged_at=logged_at)
    db.add(entry)
    db.commit()
    db.refresh(entry)
    return entry


def get_water_log_for_user(db: Session, *, water_id: str, user_id: str) -> WaterLog | None:
    """Fetch a WaterLog owned by user_id, returning None for missing or others' entries."""
    stmt = select(WaterLog).where(WaterLog.id == water_id, WaterLog.user_id == user_id)
    return db.scalar(stmt)


def delete_water_log_record(db: Session, entry: WaterLog) -> None:
    """Delete a WaterLog entry and commit."""
    db.delete(entry)
    db.commit()


def sum_water_ml_in_range(
    db: Session,
    *,
    user_id: str,
    utc_start: datetime,
    utc_end: datetime,
) -> int:
    """Compute SUM(amount_ml) via SQL aggregate for a user within [utc_start, utc_end)."""
    stmt = select(func.coalesce(func.sum(WaterLog.amount_ml), 0)).where(
        WaterLog.user_id == user_id,
        WaterLog.logged_at >= utc_start,
        WaterLog.logged_at < utc_end,
    )
    total = db.scalar(stmt)
    return int(total or 0)
