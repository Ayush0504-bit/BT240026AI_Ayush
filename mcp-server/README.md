# FitCoach MCP Server

A standalone Python Model Context Protocol (MCP) server built with the official `mcp` Python SDK (`MCPServer`, `mcp>=2.0.0`) that connects AI assistants to FitCoach's internal backend API over `stdio`.

## Tools Exposed

| Tool | Backend Endpoint | Purpose |
| --- | --- | --- |
| `lookup_nutrition(food, grams)` | `GET /internal/nutrition` | Match food name and compute calories/macros for `grams` |
| `get_daily_summary(user_id)` | `GET /internal/users/{id}/daily-summary` | Fetch today's calories, macros, water, and streak |
| `get_weekly_summary(user_id)` | `GET /internal/users/{id}/weekly-summary` | Fetch 7-day progress stats and weekly summary text |
| `log_meal(user_id, food, grams, meal_type)` | `POST /internal/users/{id}/meals` | Log a meal using server-side nutrition math |

## Local Setup & Run (`stdio`)

1. Set a matching `SERVICE_API_KEY` in `backend/.env` and in your shell environment:

```powershell
cd mcp-server
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:FITCOACH_API_URL = "http://localhost:8000"
$env:SERVICE_API_KEY = "your-shared-service-key"
.\.venv\Scripts\python.exe -m fitcoach_mcp.server
```

2. Or test interactively with the official MCP Inspector (`mcp[cli]`):

```powershell
mcp dev fitcoach_mcp/server.py
```

3. Run unit tests (mocked HTTP, no backend needed):

```powershell
pytest -v
```

## Connecting an MCP Client (Claude Desktop / Cursor / Antigravity)

Add the server configuration to your client's MCP JSON config:

```json
{
  "mcpServers": {
    "fitcoach": {
      "command": "python",
      "args": ["-m", "fitcoach_mcp.server"],
      "cwd": "C:/path/to/Ai fitness and diet coach/mcp-server",
      "env": {
        "FITCOACH_API_URL": "http://localhost:8000",
        "SERVICE_API_KEY": "your-shared-service-key"
      }
    }
  }
}
```
