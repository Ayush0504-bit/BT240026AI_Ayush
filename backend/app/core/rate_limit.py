"""Shared slowapi rate limiter (global default + route overrides) and 429 handler."""

from fastapi import Request, status
from fastapi.responses import JSONResponse
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

# Global default rate limit protects every route; auth and chat enforce tighter per-route caps.
limiter = Limiter(key_func=get_remote_address, default_limits=["120/minute"])


async def rate_limit_exceeded_handler(
    _request: Request,
    _exc: RateLimitExceeded,
) -> JSONResponse:
    """Return rate limit errors using the standardized {'detail': ...} shape."""
    return JSONResponse(
        status_code=status.HTTP_429_TOO_MANY_REQUESTS,
        content={"detail": "Too many requests. Please wait a minute and try again."},
    )
