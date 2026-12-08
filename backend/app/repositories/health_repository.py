"""Database health check repository."""

from sqlalchemy import text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session


def check_database_connection(db: Session) -> bool:
    """Execute a lightweight SELECT 1 query to verify database reachability."""
    try:
        db.execute(text("SELECT 1"))
        return True
    except SQLAlchemyError:
        return False
