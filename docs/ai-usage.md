# AI Capabilities in FitCoach

This document describes **where** and **how** AI models, embeddings, tooling protocols, and automations operate inside the FitCoach product.

## 1. AI Meal Photo Vision (`app/services/vision.py` & `app/services/llm/`)

- **Where it runs:** `POST /meals/analyze` when a user uploads a meal photo on `/log-meal`.
- **How it works:**
  1. Incoming images are validated (JPEG/PNG/WebP MIME + magic bytes, max 5 MB) and downscaled to max 1024px before upload (`Pillow`).
  2. Images are persisted via `StorageBackend` (`cloudinary` in production, local `/uploads` in dev).
  3. A provider-agnostic `LLMClient` interface supports **Gemini**, **Anthropic**, and **Mock** implementations (`LLM_PROVIDER`), with strict timeouts and one retry on transient failures.
  4. The vision prompt requests strict JSON (`{"items": [{"name", "grams", "confidence"}]}`). Invalid JSON retries once; persistent parse failure returns HTTP `502`.
  5. **Nutrition Guardrail:** FitCoach never trusts calorie/macro numbers from an LLM. Every detected food name is matched against the verified `foods` database (`match_food`: exact normalized → `pg_trgm` fuzzy → optional USDA FoodData Central cache), and calories/macros are computed deterministically server-side. Unmatched items are flagged (`unmatched=true`, confidence lowered) for user review.

## 2. 7-Day Plan Generation with Validation & Fallback (`app/services/plan_generator.py`)

- **Where it runs:** `POST /plans/generate` (triggered from `/plan`).
- **How it works:**
  1. User targets, diet type (`vegetarian`, `vegan`, `eggetarian`, etc.), allergies, cuisine preference, workout days (`2–6`), and equipment (`none`, `home`, `gym`) are sent to `LLMClient.generate_json()`.
  2. Every ingredient in the generated plan is resolved via `match_food()` and totaled server-side.
  3. Strict post-generation validation enforces: valid schema, daily calorie deviation within **±10%** of target, allergen keyword exclusion (e.g., `dairy` excludes `milk`, `paneer`, `curd`, `ghee`, `cheese`), diet restrictions, and low unknown-ingredient ratio.
  4. On validation failure, errors are fed back into the prompt (up to 2 retries). If retries still fail or `LLM_PROVIDER=mock`, a deterministic rule-based generator builds a compliant 7-day plan directly from the verified `foods` table.

## 3. Retrieval-Augmented AI Coach (`app/services/rag.py` & `app/services/embeddings.py`)

- **Where it runs:** `POST /coach/chat` on `/coach`.
- **How it works:**
  1. 15 curated nutrition and fitness Markdown guides (`/backend/knowledge/*.md`) are chunked (400–600 chars with overlap) and embedded locally into 384-dimensional vectors using `fastembed` (`BAAI/bge-small-en-v1.5`, pre-cached in the Docker image; deterministic `fake` embedder in tests).
  2. Chunks are stored in PostgreSQL `knowledge_chunks` with a `pgvector` HNSW cosine index.
  3. At query time, the user's question is embedded and matched against the top 4 chunks above a cosine similarity threshold.
  4. The LLM receives conservative system instructions (general wellness only, no medical claims), the user's current profile targets, today's consumed macros, recent weight trend, recent chat history, and retrieved chunks — and returns grounded answers with cited sources.

## 4. MCP Tooling Server (`/mcp-server`)

- **Where it runs:** Standalone Python MCP server (`MCPServer` from the official `mcp` SDK over `stdio`).
- **How it works:** Exposes 4 tools (`lookup_nutrition`, `get_daily_summary`, `get_weekly_summary`, `log_meal`) to external MCP clients (IDE / desktop assistants), authenticating to backend `/internal/*` endpoints using `X-Service-Key`.

## 5. Automated Weekly Coaching Summaries (`/automation`)

- **Where it runs:** Self-hosted `n8n` container defined in `docker-compose.yml`.
- **How it works:** Runs on a weekly schedule, queries active users via `GET /internal/users` (`X-Service-Key`), fetches deterministic weekly progress stats & summaries from `GET /internal/users/{id}/weekly-summary`, optionally polishes tone via an LLM node without altering stats, and emails each user.
