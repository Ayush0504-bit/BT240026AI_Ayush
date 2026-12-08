"""Tests for Part 2 database models, constraints, Alembic migration, and idempotent seed."""

from datetime import date
from pathlib import Path

import pytest
from alembic.config import Config
from sqlalchemy import create_engine, inspect, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from alembic import command
from app.core.db import enable_sqlite_foreign_keys
from app.models import (
    Food,
    MealItem,
    MealLog,
    MealType,
    ProgressEntry,
    User,
    UserRole,
)
from app.scripts.seed import seed_database


def test_unique_user_email_constraint(db_session: Session) -> None:
    """Inserting two users with the same email raises IntegrityError."""
    first = User(
        email="duplicate@fitcoach.app",
        password_hash="hashed_pw_1",
        name="First User",
        role=UserRole.USER,
    )
    db_session.add(first)
    db_session.flush()

    second = User(
        email="duplicate@fitcoach.app",
        password_hash="hashed_pw_2",
        name="Second User",
        role=UserRole.USER,
    )
    db_session.add(second)

    with pytest.raises(IntegrityError):
        db_session.flush()


def test_cascade_delete_of_meal_items(db_session: Session) -> None:
    """Deleting a MealLog cascades and removes its child MealItem rows."""
    user = User(
        email="cascade@fitcoach.app",
        password_hash="hashed_pw",
        name="Cascade Tester",
        role=UserRole.USER,
    )
    db_session.add(user)
    db_session.flush()

    meal_log = MealLog(
        user_id=user.id,
        meal_type=MealType.LUNCH,
        total_kcal=297.0,
        total_protein=9.8,
        total_carbs=56.0,
        total_fat=3.7,
        items=[
            MealItem(
                name="Roti (Whole Wheat)",
                grams=100.0,
                kcal=297.0,
                protein=9.8,
                carbs=56.0,
                fat=3.7,
                confidence=0.95,
            )
        ],
    )
    db_session.add(meal_log)
    db_session.flush()
    meal_id = meal_log.id

    assert (
        len(db_session.scalars(select(MealItem).where(MealItem.meal_log_id == meal_id)).all()) == 1
    )

    db_session.delete(meal_log)
    db_session.flush()

    remaining = db_session.scalars(select(MealItem).where(MealItem.meal_log_id == meal_id)).all()
    assert remaining == []


def test_unique_weight_entry_per_user_and_date(db_session: Session) -> None:
    """A user cannot record two progress_entries on the same entry_date."""
    user = User(
        email="weight@fitcoach.app",
        password_hash="hashed_pw",
        name="Weight Tester",
        role=UserRole.USER,
    )
    db_session.add(user)
    db_session.flush()

    entry_day = date(2026, 12, 1)
    db_session.add(ProgressEntry(user_id=user.id, weight_kg=72.5, entry_date=entry_day))
    db_session.flush()

    db_session.add(ProgressEntry(user_id=user.id, weight_kg=72.2, entry_date=entry_day))
    with pytest.raises(IntegrityError):
        db_session.flush()


def test_seed_is_idempotent_and_blocked_in_prod(
    db_session: Session,
) -> None:
    """Running seed_database twice succeeds cleanly; ENVIRONMENT=prod raises."""
    with pytest.raises(RuntimeError, match="ENVIRONMENT=prod"):
        seed_database(db_session, environment="prod")

    first_summary = seed_database(db_session, environment="test")
    assert first_summary["foods_added"] >= 80
    assert first_summary["users_added"] == 2
    assert first_summary["weights_added"] == 30
    assert first_summary["meals_added"] == 120
    assert first_summary["water_added"] == 120

    second_summary = seed_database(db_session, environment="test")
    assert second_summary == {
        "foods_added": 0,
        "users_added": 0,
        "weights_added": 0,
        "meals_added": 0,
        "water_added": 0,
    }
    assert len(db_session.scalars(select(Food)).all()) >= 80


def test_alembic_upgrade_head_on_fresh_database(tmp_path: Path) -> None:
    """Alembic upgrade head applies cleanly on a fresh database."""
    db_file = tmp_path / "alembic_test.db"
    db_url = f"sqlite:///{db_file.as_posix()}"

    alembic_ini = Path(__file__).resolve().parents[1] / "alembic.ini"
    alembic_cfg = Config(str(alembic_ini))
    alembic_cfg.set_main_option("sqlalchemy.url", db_url)

    command.upgrade(alembic_cfg, "head")

    engine = create_engine(db_url)
    enable_sqlite_foreign_keys(engine)
    table_names = set(inspect(engine).get_table_names())
    engine.dispose()

    expected_tables = {
        "users",
        "profiles",
        "foods",
        "meal_logs",
        "meal_items",
        "water_logs",
        "progress_entries",
        "weekly_plans",
        "plan_days",
        "plan_meals",
        "workouts",
        "knowledge_chunks",
        "chat_messages",
    }
    assert expected_tables.issubset(table_names)
