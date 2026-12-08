"""Health check response schema."""

from typing import Literal

from app.schemas.base import CamelModel


class HealthResponse(CamelModel):
    """Response payload returned by GET /health."""

    status: Literal["ok"]
    database: Literal["ok", "down"]
    version: str
