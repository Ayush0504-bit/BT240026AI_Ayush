"""Tests for /health endpoint, validation error formatting, and config guards."""

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient
from pydantic import Field, ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import Settings, settings
from app.core.db import get_db
from app.main import app, create_app
from app.schemas.base import CamelModel


def test_health_ok(client: TestClient) -> None:
    """GET /health returns status='ok', database='ok', version, and X-Request-ID."""
    response = client.get("/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "database": "ok",
        "version": settings.APP_VERSION,
    }
    assert "X-Request-ID" in response.headers


def test_health_database_down() -> None:
    """GET /health reports database='down' when SELECT 1 raises SQLAlchemyError."""

    class BrokenSession:
        def execute(self, *_args: object, **_kwargs: object) -> None:
            raise SQLAlchemyError("connection refused")

    def _broken_db() -> Generator[Session, None, None]:
        yield BrokenSession()  # type: ignore[misc]

    app.dependency_overrides[get_db] = _broken_db
    try:
        with TestClient(app) as test_client:
            response = test_client.get("/health")
    finally:
        app.dependency_overrides.clear()

    assert response.status_code == 200
    assert response.json()["database"] == "down"


def test_validation_error_format() -> None:
    """422 errors convert into {'detail': '<first error>', 'errors': {field: msg}}."""

    class SampleInput(CamelModel):
        age: int = Field(ge=13)
        target_grams: float = Field(gt=0)

    test_app = create_app()

    @test_app.post("/_test-validation")
    def _validate_sample(payload: SampleInput) -> dict[str, int | float]:
        return {"age": payload.age, "targetGrams": payload.target_grams}

    with TestClient(test_app) as test_client:
        response = test_client.post(
            "/_test-validation",
            json={"age": "not-an-int", "targetGrams": -10},
        )

    assert response.status_code == 422
    body = response.json()
    assert isinstance(body["detail"], str) and len(body["detail"]) > 0
    assert "errors" in body
    assert "age" in body["errors"]
    assert "targetGrams" in body["errors"]


def test_production_environment_rejects_placeholder_secret() -> None:
    """Settings must fail fast when ENVIRONMENT=prod uses a placeholder SECRET_KEY."""
    with pytest.raises(ValidationError, match="Invalid SECRET_KEY for ENVIRONMENT=prod"):
        Settings(
            ENVIRONMENT="prod",
            SECRET_KEY="change-me-in-production-dev-secret-key",
        )
