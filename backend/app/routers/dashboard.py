"""HTTP routes for the daily dashboard summary and hydration tracking."""

from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.models import User
from app.schemas.dashboard import (
    DashboardTodayResponse,
    WaterCreateRequest,
    WaterDeleteResponse,
    WaterLogResponse,
)
from app.services.dashboard_service import (
    add_water_entry,
    get_dashboard_today,
    remove_water_entry,
)

dashboard_router = APIRouter(prefix="/dashboard", tags=["Dashboard"])
water_router = APIRouter(prefix="/water", tags=["Water"])


@dashboard_router.get(
    "/today",
    response_model=DashboardTodayResponse,
    summary="Get today's calorie, macro, water, streak, and meals summary",
)
def read_dashboard_today(
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DashboardTodayResponse:
    """Return today's aggregated nutrition, water, streak, and grouped meals."""
    return get_dashboard_today(db, current_user, header_timezone=x_timezone)


@water_router.post(
    "",
    response_model=WaterLogResponse,
    summary="Log water intake in millilitres (1 to 2000 ml)",
)
def add_water_endpoint(
    payload: WaterCreateRequest,
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WaterLogResponse:
    """Record a water intake event and return the updated daily total."""
    return add_water_entry(db, current_user, payload, header_timezone=x_timezone)


@water_router.delete(
    "/{water_id}",
    response_model=WaterDeleteResponse,
    summary="Undo/delete a water intake entry",
)
def delete_water_endpoint(
    water_id: str,
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WaterDeleteResponse:
    """Delete a user's own water intake entry (404 for others' entries)."""
    return remove_water_entry(db, current_user, water_id, header_timezone=x_timezone)
