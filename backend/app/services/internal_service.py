"""Business logic for X-Service-Key internal endpoints used by MCP and n8n."""

from datetime import UTC, datetime, timedelta

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import MealLog, User
from app.repositories.user_repository import get_user_by_id
from app.schemas.dashboard import DashboardTodayResponse
from app.schemas.internal import (
    InternalActiveUserResponse,
    InternalLogMealRequest,
    InternalNutritionLookupResponse,
    InternalWeeklySummaryResponse,
)
from app.schemas.meal import CreateMealRequest, MealItemInput, MealLogResponse
from app.services.dashboard_service import get_dashboard_today
from app.services.meal_service import create_user_meal
from app.services.nutrition_lookup import calculate_item, match_food
from app.services.progress_service import get_progress_report


def _require_user(db: Session, user_id: str) -> User:
    user = get_user_by_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )
    return user


def list_recently_active_users(
    db: Session,
    *,
    days: int = 7,
) -> list[InternalActiveUserResponse]:
    """Return distinct users who logged at least one meal in the last `days` days."""
    cutoff = datetime.now(UTC) - timedelta(days=days)
    active_user_ids = select(MealLog.user_id).where(MealLog.logged_at >= cutoff).distinct()
    users = list(
        db.scalars(
            select(User).where(User.id.in_(active_user_ids)).order_by(User.email.asc())
        ).all()
    )
    return [InternalActiveUserResponse(id=u.id, email=u.email, name=u.name) for u in users]


def get_internal_weekly_summary(db: Session, user_id: str) -> InternalWeeklySummaryResponse:
    """Return a user's 7-day progress stats and Part 9 template summary text."""
    user = _require_user(db, user_id)
    report = get_progress_report(db, user, range_str="7d")
    return InternalWeeklySummaryResponse(
        user_id=user.id,
        email=user.email,
        name=user.name,
        range=report.range,
        goal_weight_kg=report.goal_weight_kg,
        current_weight_kg=report.current_weight_kg,
        stats=report.stats,
        summary=report.summary,
    )


def get_internal_daily_summary(db: Session, user_id: str) -> DashboardTodayResponse:
    """Return today's dashboard nutrition/water/streak summary for `user_id`."""
    user = _require_user(db, user_id)
    return get_dashboard_today(db, user)


def log_internal_user_meal(
    db: Session,
    user_id: str,
    payload: InternalLogMealRequest,
) -> MealLogResponse:
    """Log a meal for `user_id` by resolving food name via match_food."""
    user = _require_user(db, user_id)
    meal_request = CreateMealRequest(
        meal_type=payload.meal_type,
        items=[MealItemInput(name=payload.food, grams=payload.grams)],
    )
    return create_user_meal(db, user, meal_request)


def lookup_internal_nutrition(
    db: Session,
    *,
    food: str,
    grams: float,
) -> InternalNutritionLookupResponse:
    """Match a food name via DB/trigram/USDA and return portion + per-100g nutrition."""
    matched = match_food(db, food)
    if matched is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Food '{food}' was not found in the nutrition database.",
        )

    calc = calculate_item(matched, grams)
    return InternalNutritionLookupResponse(
        food_id=matched.id,
        name=matched.name,
        category=matched.category,
        grams=round(grams, 1),
        kcal=calc.kcal,
        protein=calc.protein,
        carbs=calc.carbs,
        fat=calc.fat,
        kcal100g=matched.kcal_100g,
        protein100g=matched.protein_100g,
        carbs100g=matched.carbs_100g,
        fat100g=matched.fat_100g,
    )
