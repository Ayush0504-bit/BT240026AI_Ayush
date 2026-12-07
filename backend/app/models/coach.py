"""AI Coach RAG knowledge base and chat history ORM models."""

import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import JSON, DateTime, ForeignKey, Index, String, Text, Uuid
from sqlalchemy.orm import Mapped, mapped_column

from app.core.db import Base
from app.models.enums import ChatFeedback, ChatRole
from app.models.types import EmbeddingVectorType, str_enum_type
from app.models.user import utc_now


class KnowledgeChunk(Base):
    """Fitness/nutrition RAG document snippet with 384-dim local embedding vector."""

    __tablename__ = "knowledge_chunks"

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    embedding: Mapped[list[float] | None] = mapped_column(
        EmbeddingVectorType(384),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )


class ChatMessage(Base):
    """User prompt or assistant reply stored for AI Coach conversation history."""

    __tablename__ = "chat_messages"
    __table_args__ = (Index("ix_chat_messages_user_created_at", "user_id", "created_at"),)

    id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        primary_key=True,
        default=lambda: str(uuid.uuid4()),
    )
    user_id: Mapped[str] = mapped_column(
        Uuid(as_uuid=False),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    role: Mapped[ChatRole] = mapped_column(str_enum_type(ChatRole), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    sources: Mapped[list[Any]] = mapped_column(JSON, default=list, nullable=False)
    feedback: Mapped[ChatFeedback | None] = mapped_column(
        str_enum_type(ChatFeedback),
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        default=utc_now,
        nullable=False,
    )
