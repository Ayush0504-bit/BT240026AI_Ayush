"""Unit tests for FitCoach MCP tools using mocked httpx transport."""

import json

import httpx
import pytest

from fitcoach_mcp import server
from fitcoach_mcp.client import FitCoachClientError, FitCoachInternalClient


def test_mcp_tools_call_internal_api_with_service_key(monkeypatch: pytest.MonkeyPatch) -> None:
    """All 4 MCP tools forward X-Service-Key and parse backend JSON responses."""
    recorded: list[tuple[str, str, str | None]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["X-Service-Key"] == "test-service-secret"
        body_text = request.content.decode("utf-8") if request.content else None
        recorded.append((request.method, str(request.url), body_text))

        if request.url.path == "/internal/nutrition":
            return httpx.Response(200, json={"name": "Dal Tadka", "grams": 180, "kcal": 212.4})
        if request.url.path == "/internal/users/user-1/daily-summary":
            return httpx.Response(200, json={"consumedKcal": 1400, "targetKcal": 2000})
        if request.url.path == "/internal/users/user-1/weekly-summary":
            return httpx.Response(200, json={"userId": "user-1", "summary": "Great week!"})
        if request.url.path == "/internal/users/user-1/meals" and request.method == "POST":
            return httpx.Response(201, json={"id": "meal-1", "totals": {"kcal": 297.0}})
        return httpx.Response(404, json={"detail": "Not found"})

    mock_client = FitCoachInternalClient(
        base_url="http://backend.local",
        service_key="test-service-secret",
        transport=httpx.MockTransport(handler),
    )
    monkeypatch.setattr(server, "_default_client", lambda: mock_client)

    nut = server.lookup_nutrition("Dal Tadka", 180)
    assert nut["kcal"] == 212.4

    daily = server.get_daily_summary("user-1")
    assert daily["consumedKcal"] == 1400

    weekly = server.get_weekly_summary("user-1")
    assert weekly["summary"] == "Great week!"

    logged = server.log_meal("user-1", "Roti (Whole Wheat)", 100, "lunch")
    assert logged["totals"]["kcal"] == 297.0

    assert len(recorded) == 4
    post_payload = json.loads(recorded[3][2] or "{}")
    assert post_payload == {"food": "Roti (Whole Wheat)", "grams": 100, "mealType": "lunch"}


def test_mcp_client_requires_service_key() -> None:
    """Missing SERVICE_API_KEY raises a clear FitCoachClientError before sending requests."""
    client = FitCoachInternalClient(base_url="http://localhost:8000", service_key="")
    with pytest.raises(FitCoachClientError, match="SERVICE_API_KEY"):
        client.lookup_nutrition(food="Roti", grams=70)


def test_mcp_server_registers_all_four_tools() -> None:
    """MCPServer instance exposes all four required coaching tools."""
    import anyio

    tools = anyio.run(server.mcp.list_tools)
    tool_names = {tool.name for tool in tools}
    assert tool_names == {
        "lookup_nutrition",
        "get_daily_summary",
        "get_weekly_summary",
        "log_meal",
    }
