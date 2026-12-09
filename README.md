# FitCoach AI — Fitness & Diet Coach

Full-stack AI fitness and nutrition coaching platform:

- **`/frontend`**: Next.js 16 (App Router, TypeScript, Tailwind CSS v4, shadcn/ui, TanStack Query, Recharts)
- **`/backend`**: FastAPI + SQLAlchemy 2 + PostgreSQL (`pgvector` + `pg_trgm`) + Alembic + RAG Coach + AI Meal Photo Vision
- **`/mcp-server`**: Standalone Model Context Protocol (MCP) server exposing nutrition & progress tools over `stdio`
- **`/automation`**: n8n weekly progress-summary workflow setup

---

## Run the Whole Stack

### Option A — Docker Compose (Postgres + Backend + Frontend + n8n)

1. Copy and review backend environment variables in `backend/.env` (set `SECRET_KEY`, `SERVICE_API_KEY`, and optionally `LLM_PROVIDER` / `LLM_API_KEY` / `USDA_API_KEY`):

   ```bash
   cp backend/.env.example backend/.env
   ```

2. Build and start all services:

   ```bash
   docker compose up -d --build
   ```

3. Run migrations, seed the food catalog + demo users, and ingest coach RAG guides inside the running backend container:

   ```bash
   docker compose exec backend alembic upgrade head
   docker compose exec backend python -m app.scripts.seed
   docker compose exec backend python -m app.scripts.ingest_knowledge
   ```

4. Access the services:
   - **Web App**: `http://localhost:3000` (proxies `/api/*` and `/uploads/*` same-origin to `backend:8000`)
   - **Backend Swagger**: `http://localhost:8000/docs`
   - **n8n Automation**: `http://localhost:5678`

Demo accounts created by `seed`:
- Regular user: `demo@fitcoach.app` / `Demo@1234`
- Admin user: `admin@fitcoach.app` / `Admin@1234`

---

### Option B — Local Development (Without Docker for Frontend/Backend)

1. **Backend** (requires Postgres with `pgvector`, or SQLite for quick testing):

   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m alembic upgrade head
   .\.venv\Scripts\python.exe -m app.scripts.seed
   .\.venv\Scripts\python.exe -m app.scripts.ingest_knowledge
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
   ```

2. **Frontend** (same-origin `/api/*` rewrite to `http://localhost:8000`):

   ```powershell
   cd frontend
   $env:NEXT_PUBLIC_USE_MOCK = "false"
   $env:NEXT_PUBLIC_API_URL = "/api"
   $env:BACKEND_URL = "http://localhost:8000"
   npm run dev
   ```

   To run offline in in-browser mock mode instead, omit those variables or set `NEXT_PUBLIC_USE_MOCK=true`.

3. **MCP Server** (see [`mcp-server/README.md`](./mcp-server/README.md)):

   ```powershell
   cd mcp-server
   $env:FITCOACH_API_URL = "http://localhost:8000"
   $env:SERVICE_API_KEY = "<same-key-as-backend>"
   .\.venv\Scripts\python.exe -m fitcoach_mcp.server
   ```
