# FitCoach AI — Local Setup Guide

Follow these steps to run FitCoach locally from scratch.

## Prerequisites

- **Python 3.12+**
- **Node.js 20+** and **npm**
- **Docker & Docker Compose** (recommended for PostgreSQL with `pgvector` and `n8n`)

---

## Option 1: Docker Compose (Recommended Full Stack)

1. Configure backend environment variables:

   ```bash
   cp backend/.env.example backend/.env
   ```

   Edit `backend/.env` to set `SECRET_KEY` (16+ chars), `SERVICE_API_KEY`, and optionally `LLM_PROVIDER` (`mock`, `gemini`, or `anthropic`) + `LLM_API_KEY`.

2. Start PostgreSQL (`pgvector/pgvector:pg16`), Backend, Frontend, and n8n:

   ```bash
   docker compose up -d --build
   ```

3. Apply database migrations, seed the 40+ food catalog + demo users, and ingest the 15 RAG guides:

   ```bash
   docker compose exec backend alembic upgrade head
   docker compose exec backend python -m app.scripts.seed
   docker compose exec backend python -m app.scripts.ingest_knowledge
   ```

4. Open:
   - Frontend App: `http://localhost:3000`
   - Backend Swagger: `http://localhost:8000/docs`
   - n8n UI: `http://localhost:5678`

Demo accounts (dev/test only):
- Regular user: `demo@fitcoach.app` / `Demo@1234`
- Admin user: `admin@fitcoach.app` / `Admin@1234`

---

## Option 2: Run Frontend & Backend Directly (Hot Reload)

### 1. Start PostgreSQL with `pgvector`
Run only the database container:

```bash
docker compose up -d db
```

*(For quick offline testing without Postgres, `DATABASE_URL=sqlite:///./dev.db` also works locally with Python fallback cosine search in `app/services/rag.py`.)*

### 2. Backend Setup (`/backend`)

```bash
cd backend
python -m venv .venv
# Linux/macOS: source .venv/bin/activate
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
pip install -r requirements.txt

alembic upgrade head
python -m app.scripts.seed
python -m app.scripts.ingest_knowledge
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend Setup (`/frontend`)

In a second terminal:

```bash
cd frontend
npm ci
```

**Real backend mode** (proxies `/api/*` and `/uploads/*` same-origin to `http://localhost:8000`):

```bash
# Linux/macOS
NEXT_PUBLIC_USE_MOCK=false NEXT_PUBLIC_API_URL=/api BACKEND_URL=http://localhost:8000 npm run dev
```

```powershell
# Windows PowerShell
$env:NEXT_PUBLIC_USE_MOCK = "false"
$env:NEXT_PUBLIC_API_URL = "/api"
$env:BACKEND_URL = "http://localhost:8000"
npm run dev
```

**Offline mock demo mode** (uses browser `localStorage`, no backend needed):

```bash
npm run dev
```

### 4. MCP Server (`/mcp-server`)

See [`mcp-server/README.md`](../mcp-server/README.md) to run over `stdio` and attach to an MCP-compatible AI client.
