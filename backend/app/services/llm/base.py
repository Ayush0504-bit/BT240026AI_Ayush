"""Base interface and shared HTTP retry helper for pluggable LLM providers."""

import logging
from abc import ABC, abstractmethod
from typing import Any

import httpx

logger = logging.getLogger(__name__)

# HTTP status codes considered transient and safe for one immediate retry.
_TRANSIENT_STATUS_CODES = frozenset({408, 429, 500, 502, 503, 504})


class LLMProviderError(Exception):
    """Raised when an LLM provider fails or returns an unusable response."""


class LLMClient(ABC):
    """Unified provider contract implemented by mock, Anthropic, and Gemini clients."""

    @abstractmethod
    def analyze_image(self, image_bytes: bytes, mime: str, prompt: str) -> str:
        """Analyze a meal image and return the raw text/JSON output from the model."""

    @abstractmethod
    def generate_json(self, prompt: str) -> str:
        """Generate structured JSON text from a text-only prompt."""


def post_json_with_retry(
    url: str,
    *,
    headers: dict[str, str],
    json_body: dict[str, Any],
    timeout_seconds: float = 25.0,
    transport: httpx.BaseTransport | None = None,
) -> dict[str, Any]:
    """Send a JSON POST request with timeout and one retry on transient failures."""
    last_error: Exception | None = None

    with httpx.Client(timeout=timeout_seconds, transport=transport) as client:
        for attempt in range(2):
            try:
                response = client.post(url, headers=headers, json=json_body)
                if response.status_code in _TRANSIENT_STATUS_CODES and attempt == 0:
                    logger.warning(
                        "LLM transient HTTP %s from %s, retrying once",
                        response.status_code,
                        url.split("?", maxsplit=1)[0],
                    )
                    continue
                response.raise_for_status()
                payload = response.json()
                if not isinstance(payload, dict):
                    raise LLMProviderError("Unexpected non-object JSON payload from LLM provider.")
                return payload
            except (httpx.TimeoutException, httpx.NetworkError) as exc:
                last_error = exc
                if attempt == 0:
                    logger.warning(
                        "LLM network/timeout error, retrying once: %s", type(exc).__name__
                    )
                    continue
            except httpx.HTTPStatusError as exc:
                raise LLMProviderError(
                    f"LLM provider rejected request with HTTP {exc.response.status_code}."
                ) from exc
            except ValueError as exc:
                raise LLMProviderError("LLM provider returned invalid JSON payload.") from exc

    raise LLMProviderError(f"LLM request failed after retry: {type(last_error).__name__}")
