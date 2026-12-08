"""Idempotent RAG knowledge base chunking and embedding ingestion script.

Usage (from /backend):
    python -m app.scripts.ingest_knowledge
"""

from pathlib import Path

from sqlalchemy import delete
from sqlalchemy.orm import Session

from app.core.db import SessionLocal
from app.models import KnowledgeChunk
from app.services.embeddings import EmbeddingClient, get_embedding_client

KNOWLEDGE_DIR = Path(__file__).resolve().parents[2] / "knowledge"


def chunk_markdown_text(
    text: str,
    *,
    target_chars: int = 500,
    overlap: int = 80,
) -> list[str]:
    """Split guide body text into overlapping ~400-600 character chunks."""
    cleaned = " ".join(text.strip().split())
    if not cleaned:
        return []
    if len(cleaned) <= 600:
        return [cleaned]

    chunks: list[str] = []
    start = 0
    step_back = max(0, min(overlap, target_chars // 2))

    while start < len(cleaned):
        hard_end = min(len(cleaned), start + target_chars)
        if hard_end < len(cleaned):
            # Prefer breaking on a sentence or word boundary inside [400, 600].
            search_limit = min(len(cleaned), start + 600)
            sentence_break = cleaned.rfind(". ", start + min(380, target_chars - 50), search_limit)
            if sentence_break != -1:
                end = sentence_break + 1
            else:
                space_break = cleaned.rfind(" ", start + 350, search_limit)
                end = space_break if space_break != -1 else hard_end
        else:
            end = hard_end

        chunk = cleaned[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(cleaned):
            break
        start = max(start + 1, end - step_back)

    return chunks


def parse_markdown_guide(path: Path) -> tuple[str, list[str]]:
    """Read a Markdown guide file and return (title, chunk_list)."""
    raw_lines = path.read_text(encoding="utf-8").splitlines()
    title = path.stem.replace("-", " ").title()
    body_lines: list[str] = []

    for line in raw_lines:
        stripped = line.strip()
        if stripped.startswith("# ") and not body_lines:
            title = stripped[2:].strip()
        else:
            body_lines.append(line)

    chunks = chunk_markdown_text("\n".join(body_lines))
    return title, chunks


def ingest_knowledge_base(
    db: Session,
    *,
    knowledge_dir: Path = KNOWLEDGE_DIR,
    embedding_client: EmbeddingClient | None = None,
) -> dict[str, int]:
    """Clear knowledge_chunks, chunk all *.md guides, embed them, and reload DB rows."""
    client = embedding_client or get_embedding_client()
    guide_paths = sorted(knowledge_dir.glob("*.md"))

    pending_records: list[tuple[str, str]] = []
    for path in guide_paths:
        title, chunks = parse_markdown_guide(path)
        for chunk in chunks:
            pending_records.append((title, chunk))

    db.execute(delete(KnowledgeChunk))
    if not pending_records:
        db.commit()
        return {"guides_loaded": 0, "chunks_inserted": 0}

    texts_to_embed = [f"{title}: {chunk}" for title, chunk in pending_records]
    embeddings = client.embed_batch(texts_to_embed)

    for (title, chunk), vector in zip(pending_records, embeddings, strict=True):
        db.add(
            KnowledgeChunk(
                title=title,
                content=chunk,
                embedding=vector,
            )
        )

    db.commit()
    return {
        "guides_loaded": len(guide_paths),
        "chunks_inserted": len(pending_records),
    }


def main() -> None:
    """CLI entrypoint for `python -m app.scripts.ingest_knowledge`."""
    with SessionLocal() as db:
        summary = ingest_knowledge_base(db)
    print(f"Knowledge ingestion complete: {summary}")


if __name__ == "__main__":
    main()
