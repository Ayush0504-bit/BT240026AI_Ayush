"""HTTP routes for the AI Coach RAG chat, history, and feedback."""

from fastapi import APIRouter, Depends, Header, Request
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import get_current_user
from app.core.rate_limit import limiter
from app.models import User
from app.schemas.auth import MessageResponse
from app.schemas.coach import (
    ChatMessageResponse,
    CoachChatRequest,
    CoachFeedbackRequest,
)
from app.services.coach_service import (
    clear_coach_history,
    get_coach_history,
    handle_coach_chat,
    rate_coach_message,
)

router = APIRouter(prefix="/coach", tags=["Coach"])


@router.post(
    "/chat",
    response_model=ChatMessageResponse,
    summary="Send a message to the AI Coach (RAG grounded)",
)
@limiter.limit("20/minute")
def coach_chat_endpoint(
    request: Request,
    payload: CoachChatRequest,
    x_timezone: str | None = Header(default=None, alias="X-Timezone"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatMessageResponse:
    """Embed question, retrieve nutrition/fitness guides, and return grounded reply."""
    _ = request
    return handle_coach_chat(
        db,
        current_user,
        payload,
        header_timezone=x_timezone,
    )


@router.get(
    "/history",
    response_model=list[ChatMessageResponse],
    summary="Get the last 50 AI Coach messages for the signed-in user",
)
def coach_history_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[ChatMessageResponse]:
    """Return the user's most recent 50 chat messages in chronological order."""
    return get_coach_history(db, current_user, limit=50)


@router.delete(
    "/history",
    response_model=MessageResponse,
    summary="Clear all AI Coach chat messages for the signed-in user",
)
def clear_coach_history_endpoint(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> MessageResponse:
    """Clear the user's AI Coach conversation history."""
    clear_coach_history(db, current_user)
    return MessageResponse(detail="Chat history cleared")


@router.post(
    "/messages/{message_id}/feedback",
    response_model=ChatMessageResponse,
    summary="Submit thumbs-up or thumbs-down feedback on a coach message",
)
def coach_feedback_endpoint(
    message_id: str,
    payload: CoachFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> ChatMessageResponse:
    """Persist up/down feedback on a coach reply owned by the signed-in user."""
    return rate_coach_message(db, current_user, message_id, payload)
