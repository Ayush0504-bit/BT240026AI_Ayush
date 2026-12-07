# FitCoach AI — Production Deployment Guide

This guide covers deploying **FitCoach** cleanly using:
- **PostgreSQL + `pgvector`**: Managed database on **Neon** or **Supabase**
- **Backend API**: **Render** (Docker `production` target defined in [`render.yaml`](../render.yaml))
- **Photo Storage**: **Cloudinary** (`STORAGE_BACKEND=cloudinary`, required because free/starter container disks are ephemeral)
- **Frontend Web App**: **Vercel** (Next.js App Router proxying `/api/*` → Render backend)

---

## 1. Provision Managed PostgreSQL (`pgvector`)

1. Create a PostgreSQL project on **Neon** or **Supabase** (both support `pgvector` and `pg_trgm`).
2. Copy the TLS connection string using the `postgresql+psycopg://` driver prefix:
   ```
   postgresql+psycopg://USER:PASSWORD@HOST:5432/DBNAME?sslmode=require
   ```
3. Ensure extensions are available (first migration runs `CREATE EXTENSION IF NOT EXISTS vector` and `pg_trgm`).

---

## 2. Deploy Backend to Render

The backend uses the `production` stage in [`backend/Dockerfile`](../backend/Dockerfile):
- Runs as non-root `appuser`
- Pre-downloads `BAAI/bge-small-en-v1.5` during Docker build so cold starts stay fast
- Launches [`backend/start.sh`](../backend/start.sh), which automatically executes `alembic upgrade head` before starting `gunicorn` with `uvicorn.workers.UvicornWorker`
- Exposes `GET /health` (`SELECT 1` database check) for Render's `healthCheckPath`

### Production Environment Variables (Backend)

| Variable | Example / Value | Notes |
| --- | --- | --- |
| `ENVIRONMENT` | `prod` | Enforces strong `SECRET_KEY` validation on boot and blocks dev seed users |
| `DATABASE_URL` | `postgresql+psycopg://...` | Managed Neon or Supabase Postgres URI |
| `SECRET_KEY` | `<32+ random bytes>` | Auto-generated or injected secret (never placeholder) |
| `SERVICE_API_KEY` | `<32+ random bytes>` | Shared key for `/internal/*` (MCP / n8n) |
| `CORS_ORIGINS` | `https://your-app.vercel.app` | Exact Vercel frontend URL |
| `COOKIE_SECURE` | `true` | Marks auth cookies `Secure` over HTTPS |
| `COOKIE_SAMESITE` | `lax` | First-party cookies via Next.js `/api/*` rewrite |
| `LLM_PROVIDER` | `gemini` or `anthropic` | AI vision, meal planning, and coach responses |
| `LLM_API_KEY` | `<provider API key>` | Kept server-side only |
| `STORAGE_BACKEND` | `cloudinary` | Avoids ephemeral local disk data loss |
| `CLOUDINARY_URL` | `cloudinary://API_KEY:API_SECRET@CLOUD_NAME` | Signed photo uploads |
| `EMBEDDING_PROVIDER` | `fastembed` | Uses cached `BAAI/bge-small-en-v1.5` model |
| `USDA_API_KEY` | `<optional key>` | Enables USDA FoodData Central fallback caching |
| `WEB_CONCURRENCY` | `2` | Gunicorn Uvicorn worker count |

> **Important (Production Data Hygiene):** Do **NOT** create dev accounts (`demo@fitcoach.app` / `admin@fitcoach.app`) in production. `app/scripts/seed.py` refuses to execute when `ENVIRONMENT=prod` by design. After first boot, run only `python -m app.scripts.ingest_knowledge` (to load the 15 RAG guides) and load catalog foods cleanly without dev users.

---

## 3. Deploy Frontend to Vercel

1. Import the repository in **Vercel** with Root Directory set to `frontend`.
2. Set Vercel Environment Variables:
   - `NEXT_PUBLIC_USE_MOCK=false`
   - `NEXT_PUBLIC_API_URL=/api`
   - `BACKEND_URL=https://fitcoach-api.onrender.com` *(your deployed Render URL, without trailing slash)*
3. Because [`frontend/next.config.ts`](../frontend/next.config.ts) rewrites `/api/:path*` and `/uploads/:path*` to `${BACKEND_URL}`, browser auth cookies stay **first-party** on the Vercel domain, avoiding cross-site cookie blocks on Safari/Chrome.

---

## 4. CI/CD Automation (`.github/workflows`)

- [`backend-ci.yml`](../.github/workflows/backend-ci.yml): runs Ruff lint/format checks, Alembic migration + idempotent seed + knowledge ingestion on real `pgvector/pgvector:pg16`, Pytest coverage gate (`>= 80%`), builds `--target production` Docker image, and triggers `RENDER_DEPLOY_HOOK_URL` (when configured) on `main`.
- [`frontend-ci.yml`](../.github/workflows/frontend-ci.yml): runs ESLint, `tsc --noEmit`, Vitest coverage (`npm run test:coverage`), and `next build`.
