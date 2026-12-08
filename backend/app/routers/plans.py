"""HTTP routes for weekly meal & workout plan generation, swaps, and progress."""

from fastapi import APIRouter, Depends, Header, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.models import User
from app.schemas.plan import (
    GeneratePlanRequest,
    PlanMealResponse,
    PlanWorkoutResponse,
    WeeklyPlanResponse,
    WorkoutProgressRequest,
)
from app.services.plan_service import (
    complete_user_workout,
    generate_user_weekly_plan,
    get_current_user_plan,
    swap_user_plan_meal,
    update_user_workout_progress,
)

router = APIRouter(prefix="/plans", tags=["Plans"])


@router.post(
    "/generate",
    response_model=WeeklyPlanResponse,
    summary="Generate and activate a new 7-day meal and workout plan",
)
@limiter.limit("10/minute")
def generate_plan_endpoint(
    request: Request,
    payload: GeneratePlanRequest | None = None,
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WeeklyPlanResponse:
    """Archive any prior active plan and build a validated 7-day plan."""
    _ = request
    return generate_user_weekly_plan(
        db,
        current_user,
        payload or GeneratePlanRequest(),
        header_timezone=x_timezone,
    )


@router.get(
    "/current",
    response_model=WeeklyPlanResponse,
    summary="Get the user's currently active 7-day plan",
)
def read_current_plan_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WeeklyPlanResponse:
    """Return the active weekly plan or 404 if none has been generated yet."""
    return get_current_user_plan(db, current_user)


@router.post(
    "/meals/{plan_meal_id}/swap",
    response_model=PlanMealResponse,
    summary="Swap a planned meal for a similar-calorie alternative",
)
def swap_plan_meal_endpoint(
    plan_meal_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PlanMealResponse:
    """Replace one planned meal with an alternative within +/-15% kcal."""
    return swap_user_plan_meal(db, current_user, plan_meal_id)


@router.patch(
    "/workouts/{workout_id}/progress",
    response_model=PlanWorkoutResponse,
    summary="Save checked exercise indexes on a planned workout",
)
def update_workout_progress_endpoint(
    workout_id: str,
    payload: WorkoutProgressRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PlanWorkoutResponse:
    """Persist completed exercise indexes for the signed-in user's workout."""
    return update_user_workout_progress(db, current_user, workout_id, payload)


@router.post(
    "/workouts/{workout_id}/complete",
    response_model=PlanWorkoutResponse,
    summary="Mark a planned workout complete (idempotent)",
)
def complete_workout_endpoint(
    workout_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> PlanWorkoutResponse:
    """Set completedAt on a planned workout cleanly and idempotently."""
    return complete_user_workout(db, current_user, workout_id)
