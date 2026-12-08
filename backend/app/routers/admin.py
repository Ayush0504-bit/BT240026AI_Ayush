"""Admin-only HTTP routes (/admin/*)."""

from fastapi import APIRouter, Depends, Header, Query, status
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_admin
from app.models import User
from app.schemas.admin_account import (
    AdminFoodResponse,
    AdminFoodsPageResponse,
    AdminFoodUpsertRequest,
    AdminStatsResponse,
)
from app.schemas.auth import MessageResponse
from app.services.admin_service import (
    create_admin_food,
    delete_admin_food,
    get_admin_stats,
    list_admin_foods,
    update_admin_food,
)

router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
    dependencies=[Depends(require_admin)],
)


@router.get(
    "/stats",
    response_model=AdminStatsResponse,
    summary="Get platform usage statistics and 14-day signup trend",
)
def read_admin_stats_endpoint(
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminStatsResponse:
    """Return aggregated platform counts and 14-day signups per day (admin only)."""
    return get_admin_stats(db, header_timezone=x_timezone)


@router.get(
    "/foods",
    response_model=AdminFoodsPageResponse,
    summary="List paginated foods for admin management",
)
def list_admin_foods_endpoint(
    search: str = Query(default="", max_length=120),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100, alias="pageSize"),
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFoodsPageResponse:
    """Search and paginate foods in the catalog (admin only)."""
    return list_admin_foods(db, search=search, page=page, page_size=page_size)


@router.post(
    "/foods",
    response_model=AdminFoodResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a new food entry to the catalog",
)
def create_admin_food_endpoint(
    payload: AdminFoodUpsertRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFoodResponse:
    """Create a food entry (409 on duplicate normalized name, admin only)."""
    return create_admin_food(db, payload)


@router.put(
    "/foods/{food_id}",
    response_model=AdminFoodResponse,
    summary="Update an existing food entry",
)
def update_admin_food_endpoint(
    food_id: str,
    payload: AdminFoodUpsertRequest,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> AdminFoodResponse:
    """Update per-100g nutrition values or name for an existing food (admin only)."""
    return update_admin_food(db, food_id, payload)


@router.delete(
    "/foods/{food_id}",
    response_model=MessageResponse,
    summary="Delete a food entry (preserves historical meal items)",
)
def delete_admin_food_endpoint(
    food_id: str,
    _admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Remove a food from catalog; meal_items keep values with food_id set null."""
    delete_admin_food(db, food_id)
    return MessageResponse(detail="Food deleted")
