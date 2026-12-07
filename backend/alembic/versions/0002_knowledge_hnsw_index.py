"""Add pgvector HNSW cosine distance index on knowledge_chunks.embedding.

Revision ID: 0002_knowledge_hnsw_index
Revises: 0001_initial_schema
Create Date: 2026-12-08 00:40:00
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002_knowledge_hnsw_index"
down_revision: str | Sequence[str] | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    if op.get_context().dialect.name == "postgresql":
        op.execute(
            "CREATE INDEX IF NOT EXISTS ix_knowledge_chunks_embedding_hnsw "
            "ON knowledge_chunks USING hnsw (embedding vector_cosine_ops)"
        )


def downgrade() -> None:
    if op.get_context().dialect.name == "postgresql":
        op.execute("DROP INDEX IF EXISTS ix_knowledge_chunks_embedding_hnsw")
