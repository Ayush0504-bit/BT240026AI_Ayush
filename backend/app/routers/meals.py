"""HTTP routes for meal photo analysis and meal CRUD (/meals/*)."""

from datetime import date

from fastapi import APIRouter, Depends, File, Form, Header, Query, Request, UploadFile, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.models import MealType, User
from app.schemas.auth import MessageResponse
from app.schemas.meal import (
    AnalyzeMealResponse,
    CreateMealRequest,
    MealLogResponse,
    UpdateMealRequest,
)
from app.services.meal_service import (
    create_user_meal,
    delete_user_meal,
    list_user_meals_for_date,
    update_user_meal,
)
from app.services.vision import analyze_meal_photo

router = APIRouter(prefix="/meals", tags=["Meals"])


@router.post(
    "/analyze",
    response_model=AnalyzeMealResponse,
    summary="Analyze a meal photo and return a nutrition draft",
)
@limiter.limit("10/minute")
async def analyze_meal_endpoint(
    request: Request,
    file: UploadFile = File(...),
    meal_type: MealType | None = Form(default=None, alias="mealType"),
    _current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AnalyzeMealResponse:
    """Validate/sanitize photo, detect foods via LLM, and compute server-side draft macros."""
    _ = request
    raw_bytes = await file.read()
    return analyze_meal_photo(db, raw_bytes=raw_bytes, meal_type=meal_type)


@router.post(
    "",
    response_model=MealLogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Save a confirmed meal with server-computed macros",
)
def create_meal_endpoint(
    payload: CreateMealRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MealLogResponse:
    """Persist a meal while recomputing all calories/macros from the foods table."""
    return create_user_meal(db, current_user, payload)


@router.get(
    "",
    response_model=list[MealLogResponse],
    summary="List meals for a calendar date in the user's timezone",
)
def get_meals_endpoint(
    date_param: date | None = Query(default=None, alias="date"),
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[MealLogResponse]:
    """Return the signed-in user's logged meals for YYYY-MM-DD (default today)."""
    return list_user_meals_for_date(
        db,
        current_user,
        target_date=date_param,
        header_timezone=x_timezone,
    )


@router.put(
    "/{meal_id}",
    response_model=MealLogResponse,
    summary="Update a logged meal and recompute nutrition totals",
)
@router.patch(
    "/{meal_id}",
    response_model=MealLogResponse,
    include_in_schema=False,
)
def update_meal_endpoint(
    meal_id: str,
    payload: UpdateMealRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MealLogResponse:
    """Replace items and/or update meal metadata for the signed-in user."""
    return update_user_meal(db, current_user, meal_id, payload)


@router.delete(
    "/{meal_id}",
    response_model=MessageResponse,
    summary="Delete a logged meal",
)
def delete_meal_endpoint(
    meal_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete a logged meal owned by the signed-in user."""
    delete_user_meal(db, current_user, meal_id)
    return MessageResponse(detail="Meal deleted")
