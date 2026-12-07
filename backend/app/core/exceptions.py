"""Global FastAPI exception handlers matching the frontend error contract."""

import logging

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

logger = logging.getLogger(__name__)


def _format_validation_field(loc: tuple[object, ...]) -> str:
    """Convert Pydantic error loc tuples into readable field names without location prefixes."""
    parts = [str(part) for part in loc]
    if len(parts) > 1 and parts[0] in {"body", "query", "path", "header", "cookie"}:
        parts = parts[1:]
    return ".".join(parts) if parts else "request"


async def http_exception_handler(
    _request: Request,
    exc: StarletteHTTPException,
) -> JSONResponse:
    """Return 4xx/5xx HTTP errors as {'detail': '<one friendly sentence>'}."""
    return JSONResponse(
        status_code=exc.status_code,
        content={"detail": str(exc.detail)},
        headers=exc.headers,
    )


async def validation_exception_handler(
    _request: Request,
    exc: RequestValidationError,
) -> JSONResponse:
    """Convert FastAPI 422 validation errors into {'detail': ..., 'errors': {...}}."""
    field_errors: dict[str, str] = {}
    first_message = "Validation error."

    for index, error in enumerate(exc.errors()):
        field_name = _format_validation_field(tuple(error.get("loc", ())))
        message = str(error.get("msg", "Invalid value."))
        if index == 0:
            first_message = message
        if field_name not in field_errors:
            field_errors[field_name] = message

    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={
            "detail": first_message,
            "errors": field_errors,
        },
    )


async def unhandled_exception_handler(
    _request: Request,
    exc: Exception,
) -> JSONResponse:
    """Catch unexpected server errors without leaking internals to clients."""
    logger.exception("Unhandled exception while processing request", exc_info=exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred."},
    )


def register_exception_handlers(app: FastAPI) -> None:
    """Attach all global exception handlers onto the FastAPI application."""
    app.add_exception_handler(StarletteHTTPException, http_exception_handler)  # type: ignore[arg-type]
    app.add_exception_handler(RequestValidationError, validation_exception_handler)  # type: ignore[arg-type]
    app.add_exception_handler(Exception, unhandled_exception_handler)
