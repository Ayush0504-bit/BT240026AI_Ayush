"""Shared pytest fixtures for database isolation and FastAPI TestClient calls."""

import os
import socket
from collections.abc import Generator
from urllib.parse import urlparse

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, event
from sqlalchemy.engine import Engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool


def _is_postgres_reachable(database_url: str) -> bool:
    """Quickly check TCP reachability so local tests fall back cleanly if DB is stopped."""
    parsed = urlparse(database_url.replace("postgresql+psycopg://", "postgresql://"))
    host = parsed.hostname or "localhost"
    port = parsed.port or 5432
    try:
        with socket.create_connection((host, port), timeout=0.5):
            return True
    except OSError:
        return False


def _prepare_test_database_url() -> str:
    """Use TEST_DATABASE_URL / reachable Postgres DATABASE_URL, else in-memory SQLite."""
    os.environ.setdefault("ENVIRONMENT", "test")
    os.environ["EMBEDDING_PROVIDER"] = "fake"
    os.environ["LLM_PROVIDER"] = "mock"
    os.environ["STORAGE_BACKEND"] = "local"
    os.environ["USDA_API_KEY"] = ""

    explicit_url = os.getenv("TEST_DATABASE_URL") or os.getenv("DATABASE_URL")
    if explicit_url:
        if explicit_url.startswith("sqlite") or _is_postgres_reachable(explicit_url):
            os.environ["DATABASE_URL"] = explicit_url
            return explicit_url

    # Local fallback when running pytest without a Postgres container.
    sqlite_url = "sqlite://"
    os.environ["DATABASE_URL"] = sqlite_url
    return sqlite_url


_TEST_DB_URL = _prepare_test_database_url()

import app.models  # noqa: E402, F401
from app.core.db import Base, enable_sqlite_foreign_keys, get_db  # noqa: E402
from app.core.rate_limit import limiter  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def _reset_rate_limiter() -> Generator[None, None, None]:
    """Reset in-memory slowapi counters before each test so tests never interfere."""
    limiter.reset()
    yield
    limiter.reset()


def _create_test_engine() -> Engine:
    """Create the SQLAlchemy engine used by the pytest session."""
    if _TEST_DB_URL.startswith("sqlite"):
        sqlite_engine = create_engine(
            _TEST_DB_URL,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
        enable_sqlite_foreign_keys(sqlite_engine)

        # Official SQLAlchemy recipe so SAVEPOINT rollbacks isolate db.commit() on SQLite.
        @event.listens_for(sqlite_engine, "connect")
        def _sqlite_disable_pysqlite_tx(dbapi_conn, _record) -> None:
            dbapi_conn.isolation_level = None

        @event.listens_for(sqlite_engine, "begin")
        def _sqlite_explicit_begin(conn) -> None:
            conn.exec_driver_sql("BEGIN")

        return sqlite_engine
    return create_engine(_TEST_DB_URL, pool_pre_ping=True)


@pytest.fixture(scope="session")
def test_engine() -> Generator[Engine, None, None]:
    """Create a session-scoped database engine and ensure tables exist cleanly."""
    engine = _create_test_engine()
    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture
def db_session(test_engine: Engine) -> Generator[Session, None, None]:
    """Run each test inside a rolled-back transaction so tests stay completely isolated."""
    connection = test_engine.connect()
    transaction = connection.begin()
    testing_session_local = sessionmaker(
        autocommit=False,
        autoflush=False,
        bind=connection,
        class_=Session,
        join_transaction_mode="create_savepoint",
    )
    session = testing_session_local()

    try:
        yield session
    finally:
        session.close()
        transaction.rollback()
        connection.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    """Provide a FastAPI TestClient wired to the isolated test DB session."""

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    app.dependency_overrides[get_db] = _override_get_db
    try:
        with TestClient(app) as test_client:
            yield test_client
    finally:
        app.dependency_overrides.clear()
