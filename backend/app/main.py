"""FastAPI application entrypoint, security middleware, and router registration."""

import logging
import time
import uuid

from fastapi import FastAPI, Request, Response, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from slowapi.errors import RateLimitExceeded
from slowapi.middleware import SlowAPIMiddleware

from app.core.config import settings
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, request_id_var
from app.core.rate_limit import limiter, rate_limit_exceeded_handler
from app.routers import (
    account,
    admin,
    auth,
    coach,
    dashboard,
    foods,
    health,
    internal,
    meals,
    plans,
    profile,
    progress,
)
from app.services.storage import UPLOADS_DIR

configure_logging(settings.LOG_LEVEL)
logger = logging.getLogger("fitcoach.http")

# Cap incoming request bodies slightly above the 5 MB photo cap to block oversized payloads early.
MAX_REQUEST_BODY_BYTES = 6 * 1024 * 1024


def create_app() -> FastAPI:
    """Build and configure the FastAPI application instance."""
    application = FastAPI(
        title=settings.APP_NAME,
        description="Backend REST API for FitCoach — AI Fitness & Diet Coach.",
        version=settings.APP_VERSION,
        docs_url="/docs",
        redoc_url="/redoc",
    )

    application.state.limiter = limiter
    application.add_exception_handler(RateLimitExceeded, rate_limit_exceeded_handler)  # type: ignore[arg-type]
    application.add_middleware(SlowAPIMiddleware)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Timezone", "X-Request-ID"],
    )

    @application.middleware("http")
    async def request_size_limit_middleware(request: Request, call_next) -> Response:
        """Reject requests whose Content-Length exceeds 6 MB before buffering body bytes."""
        content_length = request.headers.get("Content-Length")
        if content_length is not None:
            try:
                if int(content_length) > MAX_REQUEST_BODY_BYTES:
                    return JSONResponse(
                        status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                        content={"detail": "Request payload is too large (max 6 MB)."},
                    )
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={"detail": "Invalid Content-Length header."},
                )
        return await call_next(request)

    @application.middleware("http")
    async def security_and_request_logging_middleware(request: Request, call_next) -> Response:
        """Attach X-Request-ID, defensive security headers, and safe access logs."""
        req_id = request.headers.get("X-Request-ID") or str(uuid.uuid4())
        token = request_id_var.set(req_id)
        start_time = time.perf_counter()

        try:
            response = await call_next(request)
        finally:
            duration_ms = round((time.perf_counter() - start_time) * 1000, 2)
            request_id_var.reset(token)

        response.headers["X-Request-ID"] = req_id
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"

        logger.info(
            "%s %s -> %s",
            request.method,
            request.url.path,
            response.status_code,
            extra={
                "method": request.method,
                "path": request.url.path,
                "status_code": response.status_code,
                "duration_ms": duration_ms,
                "request_id": req_id,
            },
        )
        return response

    register_exception_handlers(application)
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
    application.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

    application.include_router(health.router)
    application.include_router(auth.router)
    application.include_router(profile.router)
    application.include_router(foods.router)
    application.include_router(meals.router)
    application.include_router(dashboard.dashboard_router)
    application.include_router(dashboard.water_router)
    application.include_router(plans.router)
    application.include_router(progress.router)
    application.include_router(coach.router)
    application.include_router(account.router)
    application.include_router(admin.router)
    application.include_router(internal.router)

    return application


app = create_app()
