"""Pydantic schemas for AI Coach chat, sources, history, and feedback."""

from datetime import datetime

from pydantic import Field, field_validator

from app.models import ChatFeedback, ChatMessage, ChatRole
from app.schemas.base import CamelModel


class CoachSourceResponse(CamelModel):
    """Citation snippet returned under an assistant reply."""

    title: str
    snippet: str


class CoachChatRequest(CamelModel):
    """Payload accepted by POST /coach/chat."""

    message: str = Field(min_length=1, max_length=500)

    @field_validator("message")
    @classmethod
    def validate_non_empty_message(cls, value: str) -> str:
        trimmed = value.strip()
        if not trimmed:
            raise ValueError("Please type a message before sending")
        return trimmed


class CoachFeedbackRequest(CamelModel):
    """Payload accepted by POST /coach/messages/{id}/feedback."""

    value: ChatFeedback


class ChatMessageResponse(CamelModel):
    """Single chat message matching /frontend/types/coach.ts ChatMessage + Part 10 sources."""

    id: str
    role: ChatRole
    content: str
    sources: list[CoachSourceResponse] = Field(default_factory=list)
    feedback: ChatFeedback | None = None
    created_at: datetime

    @classmethod
    def from_chat_message(cls, row: ChatMessage) -> "ChatMessageResponse":
        raw_sources = row.sources if isinstance(row.sources, list) else []
        parsed_sources: list[CoachSourceResponse] = []
        for src in raw_sources:
            if isinstance(src, dict):
                parsed_sources.append(
                    CoachSourceResponse(
                        title=str(src.get("title", "FitCoach Guide")),
                        snippet=str(src.get("snippet", "")),
                    )
                )
            elif isinstance(src, str):
                parsed_sources.append(CoachSourceResponse(title=src, snippet=""))

        return cls(
            id=row.id,
            role=row.role,
            content=row.content,
            sources=parsed_sources,
            feedback=row.feedback,
            created_at=row.created_at,
        )
