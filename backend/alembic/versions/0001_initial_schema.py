"""Initial schema: extensions (vector, pg_trgm), all 13 tables, and indexes.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-07 23:45:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from pgvector.sqlalchemy import Vector
from sqlalchemy.dialects import postgresql

from alembic import op

revision: str = "0001_initial_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def _is_postgres() -> bool:
    return op.get_context().dialect.name == "postgresql"


def upgrade() -> None:
    if _is_postgres():
        op.execute("CREATE EXTENSION IF NOT EXISTS vector")
        op.execute("CREATE EXTENSION IF NOT EXISTS pg_trgm")

    allergies_type = postgresql.ARRAY(sa.Text()).with_variant(sa.JSON(), "sqlite")
    embedding_type = Vector(384).with_variant(sa.JSON(), "sqlite")

    # 1. users
    op.create_table(
        "users",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("password_hash", sa.String(length=255), nullable=False),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("role", sa.String(length=32), nullable=False, server_default="user"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("role IN ('user', 'admin')", name="ck_users_role"),
        sa.UniqueConstraint("email", name="uq_users_email"),
    )
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    # 2. profiles
    op.create_table(
        "profiles",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("age", sa.Integer(), nullable=False),
        sa.Column("gender", sa.String(length=32), nullable=False),
        sa.Column("height_cm", sa.Float(), nullable=False),
        sa.Column("weight_kg", sa.Float(), nullable=False),
        sa.Column("goal_weight_kg", sa.Float(), nullable=True),
        sa.Column("activity_level", sa.String(length=32), nullable=False),
        sa.Column("goal", sa.String(length=32), nullable=False),
        sa.Column("diet_type", sa.String(length=32), nullable=False),
        sa.Column("allergies", allergies_type, nullable=False),
        sa.Column("units", sa.String(length=32), nullable=False, server_default="metric"),
        sa.Column("timezone", sa.String(length=64), nullable=False, server_default="Asia/Kolkata"),
        sa.Column("target_kcal", sa.Integer(), nullable=False),
        sa.Column("target_protein", sa.Integer(), nullable=False),
        sa.Column("target_carbs", sa.Integer(), nullable=False),
        sa.Column("target_fat", sa.Integer(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("gender IN ('male', 'female', 'other')", name="ck_profiles_gender"),
        sa.CheckConstraint(
            "activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')",
            name="ck_profiles_activity_level",
        ),
        sa.CheckConstraint("goal IN ('lose', 'maintain', 'gain')", name="ck_profiles_goal"),
        sa.CheckConstraint(
            "diet_type IN ('vegetarian', 'non_veg', 'vegan', 'eggetarian', 'balanced', 'keto', "
            "'high_protein')",
            name="ck_profiles_diet_type",
        ),
        sa.CheckConstraint("units IN ('metric', 'imperial')", name="ck_profiles_units"),
        sa.UniqueConstraint("user_id", name="uq_profiles_user_id"),
    )

    # 3. foods
    op.create_table(
        "foods",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("name_normalized", sa.String(length=200), nullable=False),
        sa.Column("category", sa.String(length=100), nullable=False, server_default="General"),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="seed"),
        sa.Column("kcal_100g", sa.Float(), nullable=False),
        sa.Column("protein_100g", sa.Float(), nullable=False),
        sa.Column("carbs_100g", sa.Float(), nullable=False),
        sa.Column("fat_100g", sa.Float(), nullable=False),
        sa.Column("default_serving_grams", sa.Float(), nullable=False, server_default="100.0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("source IN ('seed', 'usda', 'admin')", name="ck_foods_source"),
        sa.UniqueConstraint("name_normalized", name="uq_foods_name_normalized"),
    )
    op.create_index("ix_foods_name_normalized", "foods", ["name_normalized"])
    if _is_postgres():
        op.create_index(
            "ix_foods_name_normalized_trgm",
            "foods",
            ["name_normalized"],
            postgresql_using="gin",
            postgresql_ops={"name_normalized": "gin_trgm_ops"},
        )

    # 4. meal_logs
    op.create_table(
        "meal_logs",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("photo_url", sa.String(length=512), nullable=False, server_default=""),
        sa.Column("meal_type", sa.String(length=32), nullable=False),
        sa.Column("logged_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("total_kcal", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_protein", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_carbs", sa.Float(), nullable=False, server_default="0"),
        sa.Column("total_fat", sa.Float(), nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint(
            "meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')",
            name="ck_meal_logs_meal_type",
        ),
    )
    op.create_index("ix_meal_logs_user_logged_at", "meal_logs", ["user_id", "logged_at"])

    # 5. meal_items
    op.create_table(
        "meal_items",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "meal_log_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("meal_logs.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "food_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("foods.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("grams", sa.Float(), nullable=False),
        sa.Column("kcal", sa.Float(), nullable=False),
        sa.Column("protein", sa.Float(), nullable=False),
        sa.Column("carbs", sa.Float(), nullable=False),
        sa.Column("fat", sa.Float(), nullable=False),
        sa.Column("confidence", sa.Float(), nullable=False, server_default="1.0"),
    )
    op.create_index("ix_meal_items_meal_log_id", "meal_items", ["meal_log_id"])

    # 6. water_logs
    op.create_table(
        "water_logs",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("amount_ml", sa.Integer(), nullable=False),
        sa.Column("logged_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_water_logs_user_logged_at", "water_logs", ["user_id", "logged_at"])

    # 7. progress_entries
    op.create_table(
        "progress_entries",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("weight_kg", sa.Float(), nullable=False),
        sa.Column("entry_date", sa.Date(), nullable=False),
        sa.Column("note", sa.String(length=160), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("user_id", "entry_date", name="uq_progress_entries_user_date"),
    )
    op.create_index(
        "ix_progress_entries_user_entry_date",
        "progress_entries",
        ["user_id", "entry_date"],
    )

    # 8. weekly_plans
    op.create_table(
        "weekly_plans",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("status", sa.String(length=32), nullable=False, server_default="active"),
        sa.Column("targets_snapshot", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("status IN ('active', 'archived')", name="ck_weekly_plans_status"),
    )
    op.create_index("ix_weekly_plans_user_id", "weekly_plans", ["user_id"])

    # 9. plan_days
    op.create_table(
        "plan_days",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "plan_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("weekly_plans.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("day_index", sa.Integer(), nullable=False),
        sa.Column("total_kcal", sa.Float(), nullable=False, server_default="0"),
        sa.CheckConstraint(
            "day_index >= 0 AND day_index <= 6", name="ck_plan_days_day_index_range"
        ),
    )
    op.create_index("ix_plan_days_plan_id", "plan_days", ["plan_id"])

    # 10. plan_meals
    op.create_table(
        "plan_meals",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "plan_day_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("plan_days.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("meal_type", sa.String(length=32), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False, server_default=""),
        sa.Column("items", sa.JSON(), nullable=False),
        sa.Column("kcal", sa.Float(), nullable=False),
        sa.Column("protein", sa.Float(), nullable=False),
        sa.Column("carbs", sa.Float(), nullable=False),
        sa.Column("fat", sa.Float(), nullable=False),
        sa.CheckConstraint(
            "meal_type IN ('breakfast', 'lunch', 'dinner', 'snack')",
            name="ck_plan_meals_meal_type",
        ),
    )
    op.create_index("ix_plan_meals_plan_day_id", "plan_meals", ["plan_day_id"])

    # 11. workouts
    op.create_table(
        "workouts",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "plan_day_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("plan_days.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("focus", sa.String(length=120), nullable=False, server_default=""),
        sa.Column("duration_min", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("is_rest_day", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("exercises", sa.JSON(), nullable=False),
        sa.Column("completed_indexes", sa.JSON(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.UniqueConstraint("plan_day_id", name="uq_workouts_plan_day_id"),
    )

    # 12. knowledge_chunks
    op.create_table(
        "knowledge_chunks",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column("title", sa.String(length=255), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("embedding", embedding_type, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )

    # 13. chat_messages
    op.create_table(
        "chat_messages",
        sa.Column("id", sa.Uuid(as_uuid=False), primary_key=True),
        sa.Column(
            "user_id",
            sa.Uuid(as_uuid=False),
            sa.ForeignKey("users.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("role", sa.String(length=32), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("sources", sa.JSON(), nullable=False),
        sa.Column("feedback", sa.String(length=32), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.CheckConstraint("role IN ('user', 'assistant')", name="ck_chat_messages_role"),
        sa.CheckConstraint(
            "feedback IS NULL OR feedback IN ('up', 'down')",
            name="ck_chat_messages_feedback",
        ),
    )
    op.create_index("ix_chat_messages_user_created_at", "chat_messages", ["user_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_chat_messages_user_created_at", table_name="chat_messages")
    op.drop_table("chat_messages")
    op.drop_table("knowledge_chunks")
    op.drop_table("workouts")
    op.drop_index("ix_plan_meals_plan_day_id", table_name="plan_meals")
    op.drop_table("plan_meals")
    op.drop_index("ix_plan_days_plan_id", table_name="plan_days")
    op.drop_table("plan_days")
    op.drop_index("ix_weekly_plans_user_id", table_name="weekly_plans")
    op.drop_table("weekly_plans")
    op.drop_index("ix_progress_entries_user_entry_date", table_name="progress_entries")
    op.drop_table("progress_entries")
    op.drop_index("ix_water_logs_user_logged_at", table_name="water_logs")
    op.drop_table("water_logs")
    op.drop_index("ix_meal_items_meal_log_id", table_name="meal_items")
    op.drop_table("meal_items")
    op.drop_index("ix_meal_logs_user_logged_at", table_name="meal_logs")
    op.drop_table("meal_logs")
    if _is_postgres():
        op.drop_index("ix_foods_name_normalized_trgm", table_name="foods")
    op.drop_index("ix_foods_name_normalized", table_name="foods")
    op.drop_table("foods")
    op.drop_table("profiles")
    op.drop_index("ix_users_email", table_name="users")
    op.drop_table("users")
