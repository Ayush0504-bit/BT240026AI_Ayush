"""Service-key protected HTTP routes (/internal/*) for MCP server and n8n automations."""

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_service_key
from app.schemas.dashboard import DashboardTodayResponse
from app.schemas.internal import (
    InternalActiveUserResponse,
    InternalLogMealRequest,
    InternalNutritionLookupResponse,
    InternalWeeklySummaryResponse,
)
from app.schemas.meal import MealLogResponse
from app.services.internal_service import (
    get_internal_daily_summary,
    get_internal_weekly_summary,
    list_recently_active_users,
    log_internal_user_meal,
    lookup_internal_nutrition,
)

router = APIRouter(
    prefix="/internal",
    tags=["Internal"],
    dependencies=[Depends(require_service_key)],
)


@router.get(
    "/users",
    response_model=list[InternalActiveUserResponse],
    summary="List users who logged a meal in the last 7 days",
)
def internal_list_active_users(db: Session = Depends(get_db)) -> list[InternalActiveUserResponse]:
    """Return user IDs and emails active within the last 7 days."""
    return list_recently_active_users(db, days=7)


@router.get(
    "/users/{user_id}/weekly-summary",
    response_model=InternalWeeklySummaryResponse,
    summary="Get 7-day stats and summary text for one user",
)
def internal_user_weekly_summary(
    user_id: str,
    db: Session = Depends(get_db),
) -> InternalWeeklySummaryResponse:
    """Return weekly progress metrics and template summary for automation workflows."""
    return get_internal_weekly_summary(db, user_id)


@router.get(
    "/users/{user_id}/daily-summary",
    response_model=DashboardTodayResponse,
    summary="Get today's nutrition and water summary for one user",
)
def internal_user_daily_summary(
    user_id: str,
    db: Session = Depends(get_db),
) -> DashboardTodayResponse:
    """Return today's calorie, macro, water, streak, and meals summary for MCP tools."""
    return get_internal_daily_summary(db, user_id)


@router.post(
    "/users/{user_id}/meals",
    response_model=MealLogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Log a meal by food name and grams for one user",
)
def internal_log_user_meal(
    user_id: str,
    payload: InternalLogMealRequest,
    db: Session = Depends(get_db),
) -> MealLogResponse:
    """Match food by name and save a server-computed MealLog for `user_id`."""
    return log_internal_user_meal(db, user_id, payload)


@router.get(
    "/nutrition",
    response_model=InternalNutritionLookupResponse,
    summary="Lookup portion nutrition for a food name and gram weight",
)
def internal_lookup_nutrition(
    food: str = Query(min_length=1, max_length=200),
    grams: float = Query(default=100.0, gt=0, le=5000),
    db: Session = Depends(get_db),
) -> InternalNutritionLookupResponse:
    """Match a food name via DB/trigram/USDA and return calculated portion macros."""
    return lookup_internal_nutrition(db, food=food, grams=grams)
