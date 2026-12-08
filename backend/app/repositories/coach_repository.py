"""Thin database repository helpers for RAG knowledge chunks and chat messages."""

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.models import ChatFeedback, ChatMessage, ChatRole, KnowledgeChunk
from app.services.embeddings import cosine_similarity


def retrieve_top_knowledge_chunks(
    db: Session,
    *,
    query_embedding: list[float],
    limit: int = 4,
) -> list[tuple[KnowledgeChunk, float]]:
    """Fetch top `limit` chunks ordered by cosine similarity descending."""
    bind = db.get_bind()
    if bind is not None and bind.dialect.name == "postgresql":
        distance_expr = KnowledgeChunk.embedding.cosine_distance(query_embedding).label("dist")
        stmt = (
            select(KnowledgeChunk, distance_expr)
            .where(KnowledgeChunk.embedding.is_not(None))
            .order_by(distance_expr.asc())
            .limit(limit)
        )
        rows = db.execute(stmt).all()
        return [(chunk, max(0.0, 1.0 - float(dist))) for chunk, dist in rows]

    # SQLite fallback for local unit tests: compute cosine similarity in Python.
    chunks = list(db.scalars(select(KnowledgeChunk)).all())
    scored: list[tuple[KnowledgeChunk, float]] = []
    for chunk in chunks:
        if not chunk.embedding:
            continue
        sim = cosine_similarity(query_embedding, [float(v) for v in chunk.embedding])
        scored.append((chunk, sim))

    scored.sort(key=lambda pair: pair[1], reverse=True)
    return scored[:limit]


def create_chat_message(
    db: Session,
    *,
    user_id: str,
    role: ChatRole,
    content: str,
    sources: list[dict[str, str]] | None = None,
) -> ChatMessage:
    """Create and persist a single ChatMessage row."""
    row = ChatMessage(
        user_id=user_id,
        role=role,
        content=content,
        sources=sources or [],
    )
    db.add(row)
    db.flush()
    return row


def list_recent_chat_messages(
    db: Session,
    *,
    user_id: str,
    limit: int = 50,
) -> list[ChatMessage]:
    """Return the user's most recent `limit` messages ordered chronologically."""
    stmt = (
        select(ChatMessage)
        .where(ChatMessage.user_id == user_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)
    )
    rows = list(db.scalars(stmt).all())
    rows.reverse()
    return rows


def delete_chat_messages_for_user(db: Session, *, user_id: str) -> None:
    """Delete all chat messages belonging to user_id."""
    db.execute(delete(ChatMessage).where(ChatMessage.user_id == user_id))
    db.commit()


def get_chat_message_for_user(
    db: Session,
    *,
    message_id: str,
    user_id: str,
) -> ChatMessage | None:
    """Fetch a single ChatMessage owned by user_id, or None."""
    stmt = select(ChatMessage).where(
        ChatMessage.id == message_id,
        ChatMessage.user_id == user_id,
    )
    return db.scalar(stmt)


def set_chat_message_feedback(
    db: Session,
    message: ChatMessage,
    value: ChatFeedback,
) -> ChatMessage:
    """Update thumbs up/down feedback on a ChatMessage."""
    message.feedback = value
    db.commit()
    db.refresh(message)
    return message
