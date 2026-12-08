"""Business logic for Admin platform statistics and food database CRUD."""

from collections import Counter
from datetime import timedelta

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.timezone import (
    get_day_utc_bounds,
    get_local_today,
    resolve_timezone,
    utc_to_local_date,
)
from app.models import Food, FoodSource
from app.repositories.admin_repository import (
    fetch_admin_aggregate_counts,
    list_user_signup_timestamps_since,
    search_foods_paginated,
)
from app.repositories.food_repository import get_food_by_normalized_name
from app.schemas.admin_account import (
    AdminFoodResponse,
    AdminFoodsPageResponse,
    AdminFoodUpsertRequest,
    AdminStatsResponse,
    SignupDayPointResponse,
)
from app.services.nutrition_lookup import normalize


def get_admin_stats(
    db: Session,
    *,
    header_timezone: str | None = None,
) -> AdminStatsResponse:
    """Compute platform summary metrics and 14-day signup counts."""
    counts = fetch_admin_aggregate_counts(db)
    tz = resolve_timezone(header_timezone, None)
    today_local = get_local_today(tz)
    start_day = today_local - timedelta(days=13)
    utc_start, _ = get_day_utc_bounds(start_day, tz)

    signup_timestamps = list_user_signup_timestamps_since(db, since_utc=utc_start)
    signup_counts = Counter(utc_to_local_date(ts, tz) for ts in signup_timestamps)

    signups_per_day = [
        SignupDayPointResponse(
            date=(start_day + timedelta(days=offset)).isoformat(),
            count=signup_counts.get(start_day + timedelta(days=offset), 0),
        )
        for offset in range(14)
    ]

    avg_meal = float(counts["avg_kcal_per_meal"])
    return AdminStatsResponse(
        total_users=int(counts["total_users"]),
        meals_logged=int(counts["meals_logged"]),
        total_meals_logged=int(counts["meals_logged"]),
        avg_kcal_per_meal=avg_meal,
        avg_daily_calories=avg_meal,
        plans_generated=int(counts["plans_generated"]),
        active_plans_count=int(counts["active_plans"]),
        total_foods=int(counts["total_foods"]),
        signups_per_day=signups_per_day,
    )


def list_admin_foods(
    db: Session,
    *,
    search: str = "",
    page: int = 1,
    page_size: int = 20,
) -> AdminFoodsPageResponse:
    """Return a paginated, searchable list of foods for admin management."""
    rows, total = search_foods_paginated(
        db,
        search=search,
        page=page,
        page_size=page_size,
    )
    return AdminFoodsPageResponse(
        items=[AdminFoodResponse.from_food(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


def create_admin_food(db: Session, payload: AdminFoodUpsertRequest) -> AdminFoodResponse:
    """Insert a new admin-managed food after checking normalized name uniqueness."""
    norm = normalize(payload.name) or payload.name.lower()
    if get_food_by_normalized_name(db, norm) is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"A food named '{payload.name}' already exists.",
        )

    food = Food(
        name=payload.name,
        name_normalized=norm,
        category=payload.category,
        source=FoodSource.ADMIN,
        kcal_100g=round(payload.kcal_100g, 1),
        protein_100g=round(payload.protein_100g, 1),
        carbs_100g=round(payload.carbs_100g, 1),
        fat_100g=round(payload.fat_100g, 1),
        default_serving_grams=round(payload.default_serving_grams, 1),
    )
    db.add(food)
    db.commit()
    db.refresh(food)
    return AdminFoodResponse.from_food(food)


def update_admin_food(
    db: Session,
    food_id: str,
    payload: AdminFoodUpsertRequest,
) -> AdminFoodResponse:
    """Update an existing Food row, enforcing unique normalized names."""
    food = db.get(Food, food_id)
    if food is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food not found.",
        )

    norm = normalize(payload.name) or payload.name.lower()
    conflict = get_food_by_normalized_name(db, norm)
    if conflict is not None and conflict.id != food.id:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Another food named '{payload.name}' already exists.",
        )

    food.name = payload.name
    food.name_normalized = norm
    food.category = payload.category
    food.kcal_100g = round(payload.kcal_100g, 1)
    food.protein_100g = round(payload.protein_100g, 1)
    food.carbs_100g = round(payload.carbs_100g, 1)
    food.fat_100g = round(payload.fat_100g, 1)
    food.default_serving_grams = round(payload.default_serving_grams, 1)

    db.commit()
    db.refresh(food)
    return AdminFoodResponse.from_food(food)


def delete_admin_food(db: Session, food_id: str) -> None:
    """Delete a Food row (child MealItems keep historical data with food_id=NULL)."""
    food = db.get(Food, food_id)
    if food is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Food not found.",
        )

    db.delete(food)
    db.commit()
