"""Business logic for AI Coach chat, conversation history, and message feedback."""

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models import ChatRole, User
from app.repositories.coach_repository import (
    create_chat_message,
    delete_chat_messages_for_user,
    get_chat_message_for_user,
    list_recent_chat_messages,
    set_chat_message_feedback,
)
from app.schemas.coach import ChatMessageResponse, CoachChatRequest, CoachFeedbackRequest
from app.services.embeddings import EmbeddingClient
from app.services.llm import LLMClient
from app.services.rag import generate_rag_response


def handle_coach_chat(
    db: Session,
    user: User,
    payload: CoachChatRequest,
    *,
    header_timezone: str | None = None,
    embedding_client: EmbeddingClient | None = None,
    llm_client: LLMClient | None = None,
) -> ChatMessageResponse:
    """Persist user message + grounded assistant answer and return the assistant reply."""
    answer_text, sources, _ = generate_rag_response(
        db,
        user=user,
        question=payload.message,
        header_timezone=header_timezone,
        embedding_client=embedding_client,
        llm_client=llm_client,
    )

    create_chat_message(
        db,
        user_id=user.id,
        role=ChatRole.USER,
        content=payload.message,
        sources=[],
    )
    assistant_row = create_chat_message(
        db,
        user_id=user.id,
        role=ChatRole.ASSISTANT,
        content=answer_text,
        sources=sources,
    )
    db.commit()
    db.refresh(assistant_row)
    return ChatMessageResponse.from_chat_message(assistant_row)


def get_coach_history(
    db: Session,
    user: User,
    *,
    limit: int = 50,
) -> list[ChatMessageResponse]:
    """Return the user's last `limit` chat messages ordered oldest to newest."""
    rows = list_recent_chat_messages(db, user_id=user.id, limit=limit)
    return [ChatMessageResponse.from_chat_message(row) for row in rows]


def clear_coach_history(db: Session, user: User) -> None:
    """Delete all persisted AI Coach chat messages for the signed-in user."""
    delete_chat_messages_for_user(db, user_id=user.id)


def rate_coach_message(
    db: Session,
    user: User,
    message_id: str,
    payload: CoachFeedbackRequest,
) -> ChatMessageResponse:
    """Save thumbs-up or thumbs-down feedback on an assistant message owned by user."""
    message = get_chat_message_for_user(db, message_id=message_id, user_id=user.id)
    if message is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Chat message not found.",
        )
    if message.role != ChatRole.ASSISTANT:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Feedback can only be recorded on coach responses.",
        )
    updated = set_chat_message_feedback(db, message, payload.value)
    return ChatMessageResponse.from_chat_message(updated)
