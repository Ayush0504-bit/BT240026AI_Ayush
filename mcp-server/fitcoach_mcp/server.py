"""Official MCP Python SDK (MCPServer) exposing FitCoach coaching tools."""

from typing import Any

from mcp.server.mcpserver import MCPServer

from fitcoach_mcp.client import FitCoachInternalClient

mcp = MCPServer("FitCoach MCP")


def _default_client() -> FitCoachInternalClient:
    return FitCoachInternalClient()


@mcp.tool()
def lookup_nutrition(food: str, grams: float = 100.0) -> dict[str, Any]:
    """Look up server-verified calories and macros for a food name and gram portion."""
    return _default_client().lookup_nutrition(food=food, grams=grams)


@mcp.tool()
def get_daily_summary(user_id: str) -> dict[str, Any]:
    """Fetch today's calorie, macro, water, streak, and logged meals summary for a user."""
    return _default_client().get_daily_summary(user_id=user_id)


@mcp.tool()
def get_weekly_summary(user_id: str) -> dict[str, Any]:
    """Fetch 7-day nutrition stats and weekly summary text for a user."""
    return _default_client().get_weekly_summary(user_id=user_id)


@mcp.tool()
def log_meal(
    user_id: str,
    food: str,
    grams: float,
    meal_type: str = "snack",
) -> dict[str, Any]:
    """Log a meal by food name and grams for a user using server-side nutrition calculation."""
    return _default_client().log_meal(
        user_id=user_id,
        food=food,
        grams=grams,
        meal_type=meal_type,
    )


if __name__ == "__main__":
    # MCPServer uses stdio transport by default when executed directly.
    mcp.run()
