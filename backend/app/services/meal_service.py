"""Business logic for creating, listing, updating, and deleting meals."""

from datetime import UTC, date, datetime

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.timezone import get_day_utc_bounds, get_local_today, resolve_timezone
from app.models import Food, MealItem, MealLog, User
from app.repositories.meal_repository import (
    delete_meal_record,
    get_food_by_id,
    get_meal_for_user,
    list_meals_in_utc_range,
    save_meal,
)
from app.repositories.profile_repository import get_profile_by_user_id
from app.schemas.meal import CreateMealRequest, MealItemInput, MealLogResponse, UpdateMealRequest
from app.services.nutrition_lookup import calculate_item, match_food


def _normalize_utc(dt: datetime | None) -> datetime:
    """Ensure logged_at is timezone-aware UTC."""
    if dt is None:
        return datetime.now(UTC)
    if dt.tzinfo is None:
        return dt.replace(tzinfo=UTC)
    return dt.astimezone(UTC)


def _resolve_food_for_input(db: Session, item: MealItemInput) -> Food:
    """Resolve food by foodId first, then match_food; raise 422 if unknown."""
    food: Food | None = None
    if item.food_id:
        food = get_food_by_id(db, item.food_id)

    if food is None:
        food = match_food(db, item.name)

    if food is None:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=f"Unknown food: {item.name}, please pick one from the list",
        )
    return food


def _build_meal_items_and_totals(
    db: Session,
    items: list[MealItemInput],
) -> tuple[list[MealItem], float, float, float, float]:
    """Build MealItem rows with server-computed nutrition and summed meal totals."""
    orm_items: list[MealItem] = []
    total_kcal = 0.0
    total_protein = 0.0
    total_carbs = 0.0
    total_fat = 0.0

    for item in items:
        food = _resolve_food_for_input(db, item)
        grams = round(item.grams, 1)
        calc = calculate_item(food, grams)

        total_kcal = round(total_kcal + calc.kcal, 1)
        total_protein = round(total_protein + calc.protein, 1)
        total_carbs = round(total_carbs + calc.carbs, 1)
        total_fat = round(total_fat + calc.fat, 1)

        orm_items.append(
            MealItem(
                food_id=food.id,
                name=food.name,
                grams=grams,
                kcal=calc.kcal,
                protein=calc.protein,
                carbs=calc.carbs,
                fat=calc.fat,
                confidence=round(item.confidence, 2),
            )
        )

    return orm_items, total_kcal, total_protein, total_carbs, total_fat


def create_user_meal(db: Session, user: User, payload: CreateMealRequest) -> MealLogResponse:
    """Create a confirmed MealLog while recomputing every calorie/macro server-side."""
    orm_items, total_kcal, total_protein, total_carbs, total_fat = _build_meal_items_and_totals(
        db, payload.items
    )
    meal_log = MealLog(
        user_id=user.id,
        photo_url=payload.photo_url.strip(),
        meal_type=payload.meal_type,
        logged_at=_normalize_utc(payload.logged_at),
        total_kcal=total_kcal,
        total_protein=total_protein,
        total_carbs=total_carbs,
        total_fat=total_fat,
        items=orm_items,
    )
    saved = save_meal(db, meal_log)
    return MealLogResponse.from_meal_log(saved)


def list_user_meals_for_date(
    db: Session,
    user: User,
    target_date: date | None = None,
    *,
    header_timezone: str | None = None,
) -> list[MealLogResponse]:
    """Return all meals for target_date (default today) evaluated in the user's timezone."""
    profile = user.profile or get_profile_by_user_id(db, user.id)
    user_tz = resolve_timezone(header_timezone, profile.timezone if profile else None)
    local_day = target_date or get_local_today(user_tz)
    utc_start, utc_end = get_day_utc_bounds(local_day, user_tz)

    meals = list_meals_in_utc_range(
        db,
        user_id=user.id,
        utc_start=utc_start,
        utc_end=utc_end,
    )
    return [MealLogResponse.from_meal_log(meal) for meal in meals]


def update_user_meal(
    db: Session,
    user: User,
    meal_id: str,
    payload: UpdateMealRequest,
) -> MealLogResponse:
    """Update meal metadata and/or replace items, recomputing totals server-side."""
    meal_log = get_meal_for_user(db, meal_id=meal_id, user_id=user.id)
    if meal_log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meal not found.",
        )

    if payload.meal_type is not None:
        meal_log.meal_type = payload.meal_type
    if payload.logged_at is not None:
        meal_log.logged_at = _normalize_utc(payload.logged_at)
    if payload.items is not None:
        orm_items, total_kcal, total_protein, total_carbs, total_fat = _build_meal_items_and_totals(
            db, payload.items
        )
        meal_log.items.clear()
        db.flush()
        meal_log.items.extend(orm_items)
        meal_log.total_kcal = total_kcal
        meal_log.total_protein = total_protein
        meal_log.total_carbs = total_carbs
        meal_log.total_fat = total_fat

    saved = save_meal(db, meal_log)
    return MealLogResponse.from_meal_log(saved)


def delete_user_meal(db: Session, user: User, meal_id: str) -> None:
    """Delete a user's meal log (returns 404 for missing or another user's meal)."""
    meal_log = get_meal_for_user(db, meal_id=meal_id, user_id=user.id)
    if meal_log is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Meal not found.",
        )
    delete_meal_record(db, meal_log)
