"""Tests for Part 3 authentication endpoints, cookies, JWTs, rate limits, and RBAC."""

from collections.abc import Generator
from datetime import timedelta

from fastapi import Depends
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.db import get_db
from app.core.deps import require_admin
from app.core.security import (
    ACCESS_COOKIE_NAME,
    REFRESH_COOKIE_NAME,
    create_access_token,
    create_refresh_token,
    hash_password,
)
from app.main import create_app
from app.models import User, UserRole


def test_register_ok(client: TestClient) -> None:
    """POST /auth/register normalizes email, defaults name, sets cookies, returns AuthResponse."""
    response = client.post(
        "/auth/register",
        json={"email": "Priya.Nair@Example.com", "password": "Password1"},
    )

    assert response.status_code == 201
    data = response.json()
    assert data["user"]["email"] == "priya.nair@example.com"
    assert data["user"]["name"] == "priya.nair"
    assert data["user"]["role"] == "user"
    assert data["user"]["hasProfile"] is False
    assert "createdAt" in data["user"]
    assert isinstance(data["token"], str) and len(data["token"]) > 10
    assert ACCESS_COOKIE_NAME in response.cookies
    assert REFRESH_COOKIE_NAME in response.cookies


def test_register_duplicate_email_409(client: TestClient) -> None:
    """Registering a duplicate email (even with different casing) returns 409."""
    client.post(
        "/auth/register",
        json={"email": "rohan@fitcoach.app", "password": "Password1", "name": "Rohan"},
    )

    duplicate = client.post(
        "/auth/register",
        json={"email": "ROHAN@fitcoach.app", "password": "Password1", "name": "Rohan 2"},
    )

    assert duplicate.status_code == 409
    assert duplicate.json() == {"detail": "Email already registered"}


def test_register_weak_password_422(client: TestClient) -> None:
    """Weak passwords (<8 chars or missing digit) fail with structured 422 format."""
    short_pw = client.post(
        "/auth/register",
        json={"email": "short@fitcoach.app", "password": "Pass1"},
    )
    assert short_pw.status_code == 422
    assert "password" in short_pw.json()["errors"]

    no_digit_pw = client.post(
        "/auth/register",
        json={"email": "nodigit@fitcoach.app", "password": "StrongPassword"},
    )
    assert no_digit_pw.status_code == 422
    assert "password" in no_digit_pw.json()["errors"]


def test_login_ok(client: TestClient) -> None:
    """POST /auth/login succeeds with valid credentials and sets HTTP-only cookies."""
    client.post(
        "/auth/register",
        json={"email": "aarav@fitcoach.app", "password": "Password1", "name": "Aarav"},
    )
    client.post("/auth/logout")

    response = client.post(
        "/auth/login",
        json={"email": "AARAV@fitcoach.app", "password": "Password1"},
    )

    assert response.status_code == 200
    data = response.json()
    assert data["user"]["email"] == "aarav@fitcoach.app"
    assert data["user"]["name"] == "Aarav"
    assert ACCESS_COOKIE_NAME in response.cookies
    assert REFRESH_COOKIE_NAME in response.cookies


def test_login_wrong_password_and_unknown_email_401(client: TestClient) -> None:
    """Both unknown email and wrong password return identical generic 401 message."""
    client.post(
        "/auth/register",
        json={"email": "user@fitcoach.app", "password": "Password1"},
    )
    client.post("/auth/logout")

    bad_pw = client.post(
        "/auth/login",
        json={"email": "user@fitcoach.app", "password": "WrongPassword9"},
    )
    unknown_email = client.post(
        "/auth/login",
        json={"email": "missing@fitcoach.app", "password": "Password1"},
    )

    assert bad_pw.status_code == 401
    assert unknown_email.status_code == 401
    assert bad_pw.json() == {"detail": "Invalid email or password"}
    assert unknown_email.json() == {"detail": "Invalid email or password"}


def test_me_without_cookie_401(client: TestClient) -> None:
    """GET /auth/me without access_token cookie returns 401 'Please log in again'."""
    response = client.get("/auth/me")
    assert response.status_code == 401
    assert response.json() == {"detail": "Please log in again"}


def test_me_with_cookie_ok(client: TestClient) -> None:
    """GET /auth/me returns the signed-in User payload matching frontend User type."""
    reg = client.post(
        "/auth/register",
        json={"email": "me@fitcoach.app", "password": "Password1", "name": "Meera"},
    )
    assert reg.status_code == 201

    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == "me@fitcoach.app"
    assert me.json()["name"] == "Meera"
    assert me.json()["role"] == "user"
    assert me.json()["hasProfile"] is False
    assert "id" in me.json()
    assert "createdAt" in me.json()


def test_logout_clears_cookies(client: TestClient) -> None:
    """POST /auth/logout clears auth cookies so subsequent /auth/me returns 401."""
    client.post(
        "/auth/register",
        json={"email": "logout@fitcoach.app", "password": "Password1"},
    )
    assert client.get("/auth/me").status_code == 200

    logout_res = client.post("/auth/logout")
    assert logout_res.status_code == 200
    assert "access_token=" in ";".join(logout_res.headers.get_list("set-cookie"))
    assert client.get("/auth/me").status_code == 401


def test_refresh_works(client: TestClient) -> None:
    """POST /auth/refresh uses refresh_token cookie to issue a valid access_token cookie."""
    client.post(
        "/auth/register",
        json={"email": "refresh@fitcoach.app", "password": "Password1", "name": "Dev"},
    )
    client.cookies.delete(ACCESS_COOKIE_NAME)
    assert client.get("/auth/me").status_code == 401

    refresh_res = client.post("/auth/refresh")
    assert refresh_res.status_code == 200
    assert refresh_res.json()["user"]["email"] == "refresh@fitcoach.app"
    assert ACCESS_COOKIE_NAME in refresh_res.cookies
    assert client.get("/auth/me").status_code == 200


def test_expired_and_wrong_type_token_rejected(client: TestClient, db_session: Session) -> None:
    """Expired access tokens and refresh tokens presented as access tokens return 401."""
    user = User(
        email="expired@fitcoach.app",
        password_hash=hash_password("Password1"),
        name="Expired Tester",
        role=UserRole.USER,
    )
    db_session.add(user)
    db_session.flush()

    expired_token = create_access_token(
        user.id,
        role=user.role.value,
        expires_delta=timedelta(seconds=-5),
    )
    client.cookies.set(ACCESS_COOKIE_NAME, expired_token)
    expired_res = client.get("/auth/me")
    assert expired_res.status_code == 401
    assert expired_res.json() == {"detail": "Please log in again"}

    wrong_type_token = create_refresh_token(user.id, role=user.role.value)
    client.cookies.set(ACCESS_COOKIE_NAME, wrong_type_token)
    wrong_type_res = client.get("/auth/me")
    assert wrong_type_res.status_code == 401
    assert wrong_type_res.json() == {"detail": "Please log in again"}


def test_admin_route_blocked_for_normal_user(db_session: Session) -> None:
    """require_admin returns 403 for role='user' and allows role='admin'."""
    test_app = create_app()

    @test_app.get("/_test-admin")
    def _admin_only(admin: User = Depends(require_admin)) -> dict[str, str]:
        return {"email": admin.email}

    def _override_get_db() -> Generator[Session, None, None]:
        yield db_session

    test_app.dependency_overrides[get_db] = _override_get_db

    normal_user = User(
        email="member@fitcoach.app",
        password_hash=hash_password("Password1"),
        name="Regular Member",
        role=UserRole.USER,
    )
    admin_user = User(
        email="boss@fitcoach.app",
        password_hash=hash_password("AdminPass1"),
        name="Admin User",
        role=UserRole.ADMIN,
    )
    db_session.add_all([normal_user, admin_user])
    db_session.flush()

    with TestClient(test_app) as test_client:
        test_client.post(
            "/auth/login",
            json={"email": "member@fitcoach.app", "password": "Password1"},
        )
        forbidden = test_client.get("/_test-admin")
        assert forbidden.status_code == 403

        test_client.post(
            "/auth/login",
            json={"email": "boss@fitcoach.app", "password": "AdminPass1"},
        )
        allowed = test_client.get("/_test-admin")
        assert allowed.status_code == 200
        assert allowed.json() == {"email": "boss@fitcoach.app"}


def test_auth_login_rate_limit_429(client: TestClient) -> None:
    """More than 10 login attempts per minute from the same IP triggers HTTP 429."""
    for _ in range(10):
        res = client.post(
            "/auth/login",
            json={"email": "nobody@fitcoach.app", "password": "Password1"},
        )
        assert res.status_code == 401

    limited = client.post(
        "/auth/login",
        json={"email": "nobody@fitcoach.app", "password": "Password1"},
    )
    assert limited.status_code == 429
    assert "detail" in limited.json()
