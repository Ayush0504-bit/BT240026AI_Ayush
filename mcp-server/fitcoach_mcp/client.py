"""Thin httpx client for calling FitCoach /internal endpoints with X-Service-Key."""

import os
from typing import Any

import httpx


class FitCoachClientError(RuntimeError):
    """Raised when configuration is missing or the FitCoach backend returns an error."""


class FitCoachInternalClient:
    """Synchronous HTTP client attaching X-Service-Key for FitCoach internal endpoints."""

    def __init__(
        self,
        *,
        base_url: str | None = None,
        service_key: str | None = None,
        timeout_seconds: float = 15.0,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        raw_url = base_url if base_url is not None else os.getenv("FITCOACH_API_URL", "")
        raw_key = service_key if service_key is not None else os.getenv("SERVICE_API_KEY", "")

        self.base_url = (raw_url.strip() or "http://localhost:8000").rstrip("/")
        self.service_key = raw_key.strip()
        self.timeout_seconds = timeout_seconds
        self.transport = transport

    def _headers(self) -> dict[str, str]:
        if not self.service_key:
            raise FitCoachClientError("SERVICE_API_KEY environment variable is required.")
        return {
            "X-Service-Key": self.service_key,
            "Accept": "application/json",
        }

    def _request(
        self,
        method: str,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        json_body: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        with httpx.Client(timeout=self.timeout_seconds, transport=self.transport) as client:
            response = client.request(
                method,
                f"{self.base_url}{path}",
                headers=self._headers(),
                params=params,
                json=json_body,
            )

        if not response.is_success:
            try:
                detail = response.json().get("detail", response.text)
            except ValueError:
                detail = response.text
            raise FitCoachClientError(f"FitCoach API error ({response.status_code}): {detail}")

        payload = response.json()
        if not isinstance(payload, dict):
            raise FitCoachClientError("Unexpected non-object JSON payload from FitCoach API.")
        return payload

    def lookup_nutrition(self, *, food: str, grams: float) -> dict[str, Any]:
        """Call GET /internal/nutrition?food=&grams=."""
        return self._request(
            "GET",
            "/internal/nutrition",
            params={"food": food, "grams": grams},
        )

    def get_daily_summary(self, *, user_id: str) -> dict[str, Any]:
        """Call GET /internal/users/{user_id}/daily-summary."""
        return self._request("GET", f"/internal/users/{user_id}/daily-summary")

    def get_weekly_summary(self, *, user_id: str) -> dict[str, Any]:
        """Call GET /internal/users/{user_id}/weekly-summary."""
        return self._request("GET", f"/internal/users/{user_id}/weekly-summary")

    def log_meal(
        self,
        *,
        user_id: str,
        food: str,
        grams: float,
        meal_type: str,
    ) -> dict[str, Any]:
        """Call POST /internal/users/{user_id}/meals."""
        return self._request(
            "POST",
            f"/internal/users/{user_id}/meals",
            json_body={
                "food": food,
                "grams": grams,
                "mealType": meal_type,
            },
        )
