"""Business logic for service health checks."""

import logging

from sqlalchemy.orm import Session

from app.core.config import settings
from app.repositories.health_repository import check_database_connection
from app.schemas.health import HealthResponse

logger = logging.getLogger(__name__)


def get_health_status(db: Session) -> HealthResponse:
    """Check database connectivity and build the public health response."""
    db_ok = check_database_connection(db)
    if not db_ok:
        logger.warning("Health check database probe failed")

    return HealthResponse(
        status="ok",
        database="ok" if db_ok else "down",
        version=settings.APP_VERSION,
    )
