"""Custom SQLAlchemy column types compatible with both PostgreSQL and SQLite tests."""

from enum import Enum
from typing import Any

from pgvector.sqlalchemy import Vector
from sqlalchemy import JSON, Text
from sqlalchemy import Enum as SAEnum
from sqlalchemy.dialects.postgresql import ARRAY
from sqlalchemy.engine import Dialect
from sqlalchemy.types import TypeDecorator


def str_enum_type(enum_cls: type[Enum], length: int = 32) -> SAEnum:
    """Create a validated string-backed SQLAlchemy Enum using enum .value strings."""
    return SAEnum(
        enum_cls,
        values_callable=lambda items: [item.value for item in items],
        native_enum=False,
        validate_strings=True,
        length=length,
    )


class StringArrayType(TypeDecorator[list[str]]):
    """Stores list[str] as TEXT[] in PostgreSQL and JSON in SQLite."""

    impl = JSON
    cache_ok = True

    def load_dialect_impl(self, dialect: Dialect) -> Any:
        if dialect.name == "postgresql":
            return dialect.type_descriptor(ARRAY(Text()))
        return dialect.type_descriptor(JSON())

    def process_bind_param(self, value: list[str] | None, dialect: Dialect) -> list[str]:
        return list(value) if value is not None else []

    def process_result_value(self, value: list[str] | None, dialect: Dialect) -> list[str]:
        return list(value) if value is not None else []


class EmbeddingVectorType(TypeDecorator[list[float]]):
    """Stores 384-dim embeddings as pgvector VECTOR(384) on Postgres and JSON on SQLite."""

    impl = JSON
    cache_ok = True

    def __init__(self, dimensions: int = 384) -> None:
        super().__init__()
        self.dimensions = dimensions

    def load_dialect_impl(self, dialect: Dialect) -> Any:
        if dialect.name == "postgresql":
            return dialect.type_descriptor(Vector(self.dimensions))
        return dialect.type_descriptor(JSON())
