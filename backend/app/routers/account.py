"""Authenticated account management HTTP routes (/account/*)."""

import json

from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.security import clear_auth_cookies
from app.models import User
from app.schemas.admin_account import ChangePasswordRequest, DeleteAccountRequest
from app.schemas.auth import MessageResponse
from app.services.account_service import (
    change_user_password,
    delete_user_account,
    export_user_data,
)

router = APIRouter(prefix="/account", tags=["Account"])


@router.put(
    "/password",
    response_model=MessageResponse,
    summary="Change the signed-in user's password",
)
def change_password_endpoint(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Verify currentPassword and update stored bcrypt password hash."""
    change_user_password(db, current_user, payload)
    return MessageResponse(detail="Password updated successfully")


@router.get(
    "/export",
    summary="Download all personal FitCoach data as a JSON file",
)
def export_account_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Return user's profile, meals, water, weights, plans, and chat history as attachment."""
    export_payload = export_user_data(db, current_user)
    filename = f"fitcoach-export-{current_user.id}.json"
    return Response(
        content=json.dumps(export_payload, indent=2),
        media_type="application/json",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.delete(
    "",
    response_model=MessageResponse,
    summary="Permanently delete the user's account and all data",
)
def delete_account_endpoint(
    payload: DeleteAccountRequest,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Delete user + cascading records (requires confirm='DELETE') and clear cookies."""
    _ = payload
    delete_user_account(db, current_user)
    clear_auth_cookies(response)
    return MessageResponse(detail="Account deleted successfully")
