# FitCoach AI — Viva & Codebase Q&A Notes (25 Questions)

### Architecture & Integration
1. **Why does Next.js proxy `/api/*` requests instead of calling FastAPI directly on port `8000`?**
   So authentication cookies (`access_token`, `refresh_token`) remain first-party on the frontend origin in both local dev and Vercel production, eliminating third-party cookie blocking and cross-site CORS preflight issues.
   - Files: `frontend/next.config.ts`, `frontend/lib/api/config.ts`, `frontend/lib/api/client.ts`

2. **How does the frontend support both offline demos and live backend execution cleanly?**
   A single `NEXT_PUBLIC_USE_MOCK` flag in `frontend/lib/api/config.ts` routes every API call in `frontend/lib/api/index.ts` either to in-browser `localStorage` mocks (`frontend/lib/api/mock.ts`) or same-origin `/api/*` HTTP calls (`frontend/lib/api/client.ts`).
   - Files: `frontend/lib/api/config.ts`, `frontend/lib/api/index.ts`, `frontend/lib/api/mock.ts`

3. **How are TypeScript frontend types kept in sync with FastAPI schemas?**
   `openapi-typescript` generates `frontend/types/api.generated.ts` directly from `/openapi.json`, and `frontend/lib/api/index.ts` maps backend DTO differences (like `kcal100g` / `kcalPer100G` and `AdminFoodsPageResponse`) into UI schemas.
   - Files: `docs/openapi.json`, `frontend/types/api.generated.ts`, `frontend/lib/api/index.ts`

### Authentication & Security
4. **Why store JWTs in `HttpOnly` cookies rather than `localStorage` alone?**
   `HttpOnly` cookies cannot be read by JavaScript, mitigating token exfiltration via XSS attacks while automatically traveling on same-origin `/api/*` requests.
   - Files: `backend/app/core/security.py`, `backend/app/routers/auth.py`

5. **How does automatic token refresh avoid redirect loops and stampedes?**
   `rawApiFetch` in `frontend/lib/api/client.ts` skips refresh on `/auth/refresh` / `/auth/login` / `/auth/register`, shares one `refreshInFlight` promise across concurrent `401` responses, retries once on success, and only redirects to `/login` when off public routes.
   - Files: `frontend/lib/api/client.ts`

6. **How is secret safety enforced in production startup vs service-to-service auth?**
   `Settings.validate_production_settings` fails fast if `ENVIRONMENT=prod` uses a placeholder or short `SECRET_KEY`, and `require_service_key` uses `secrets.compare_digest` for constant-time comparison on `X-Service-Key`.
   - Files: `backend/app/core/config.py`, `backend/app/core/deps.py`, `docs/security.md`

7. **Why return `404` instead of `403` when accessing another user's meal or water entry?**
   Returning `404` prevents IDOR enumeration attacks where an attacker probes UUIDs to discover whether another user's record exists. Every repository helper scopes queries by `user_id`.
   - Files: `backend/app/repositories/meal_repository.py`, `backend/app/repositories/water_repository.py`, `docs/security.md`

8. **What happens if someone runs the dev seed script in production?**
   `seed_database()` checks `ENVIRONMENT == "prod"` and raises a `RuntimeError` immediately so demo/admin test passwords (`Demo@1234` / `Admin@1234`) are never created in production.
   - Files: `backend/app/scripts/seed.py`

### Nutrition, Vision & Storage
9. **Why does FitCoach compute meal calories and macros on the server instead of using LLM calorie estimates directly?**
   Vision LLMs hallucinate quantities and macros. FitCoach lets the LLM identify `{ name, grams, confidence }`, then resolves each item via `match_food()` against verified per-100g data in PostgreSQL and calculates nutrition deterministically.
   - Files: `backend/app/services/vision.py`, `backend/app/services/nutrition_lookup.py`, `backend/app/services/meal_service.py`

10. **How does `match_food()` resolve food names step by step?**
    (1) Normalize text (`normalize()`), check exact `name_normalized` match; (2) check PostgreSQL `pg_trgm` trigram similarity above threshold (with Python fuzzy fallback on SQLite); (3) if `USDA_API_KEY` is configured, query USDA FoodData Central with timeout and cache the result in `foods` (`source="usda"`).
    - Files: `backend/app/services/nutrition_lookup.py`, `backend/app/repositories/food_repository.py`

11. **Why keep client-side calorie scaling in the UI if the backend always recomputes on save?**
    Returning per-100g values (`kcal100g`, etc.) lets the review UI recalculate edited grams instantaneously at zero network cost, while `POST /meals` and `PUT /meals/{id}` recompute authoritative totals before persisting.
    - Files: `frontend/components/meal/detected-food-card.tsx`, `frontend/lib/nutrition.ts`, `backend/app/services/meal_service.py`

12. **What safety checks are applied to uploaded meal images?**
    Extension/MIME allowlist (`jpeg`, `png`, `webp`), 5 MB size cap, `6 MB` middleware body limit, Pillow header/image verification (stripping EXIF and verifying decode), and max-dimension resizing (`1024px`).
    - Files: `backend/app/services/vision.py`, `backend/app/main.py`

13. **Why is `STORAGE_BACKEND=cloudinary` required on Render instead of local disk `/uploads`?**
    Container platforms use ephemeral filesystems that wipe `/app/uploads` on every restart or deploy; Cloudinary persists uploaded photos durably via signed API uploads.
    - Files: `backend/app/services/storage.py`, `render.yaml`, `docs/deployment.md`

### Targets, Timezones, Dashboard & Progress
14. **How are calorie and macro targets calculated during onboarding?**
    Mifflin-St Jeor BMR * PAL activity factor → goal offset (`lose -450`, `maintain 0`, `gain +300`) → safety calorie floor (`1500` male / `1200` female / `1350` other) → protein `1.8 g/kg`, fat `25%` of kcal, remaining kcal to carbs.
    - Files: `backend/app/services/targets.py`, `frontend/lib/nutrition.ts`

15. **How are local day boundaries and streaks calculated consistently across timezones?**
    A shared timezone helper reads `X-Timezone` header → profile timezone → default `Asia/Kolkata`, converts local `date` boundaries (`00:00:00` to `23:59:59.999999`) to UTC `datetime` ranges, and evaluates streaks in local user dates.
    - Files: `backend/app/core/timezone.py`, `backend/app/services/dashboard_service.py`, `backend/app/services/progress_service.py`

16. **How does Dashboard avoid N+1 database queries?**
    `get_dashboard_today` fetches user profile, aggregated water total, active workout, and today's meals (with `selectinload(MealLog.items)`) using a constant small number of queries verified by an automated SQLAlchemy query-counter test.
    - Files: `backend/app/services/dashboard_service.py`, `backend/tests/test_dashboard.py`

17. **Does logging a new weight automatically change calorie targets?**
    No (`POST /progress/weight` upserts daily weight and syncs `profile.weight_kg` only if the entry is the latest, without overwriting nutrition targets until the user explicitly saves profile settings).
    - Files: `backend/app/services/progress_service.py`

18. **Why does deleting a catalog food in Admin preserve historical meal items?**
    `MealItem.food_id` has `ondelete="SET NULL"` and `MealItem` stores snapshot columns (`name`, `grams`, `kcal`, `protein`, `carbs`, `fat`), so historical nutrition logs never break when catalog items are removed.
    - Files: `backend/app/models/meal.py`, `backend/app/services/admin_service.py`

### Weekly Plan & RAG Coach
19. **How do you guarantee an AI-generated 7-day plan respects calorie targets, diet types, and allergies?**
    `plan_generator.py` computes ingredient macros server-side, validates every day within ±10% kcal, checks an allergen-keyword dictionary (`dairy` → `paneer`, `curd`, `ghee`, etc.) and diet rules (`vegetarian`, `vegan`, `eggetarian`), regenerates up to twice with failure feedback, and falls back deterministically if invalid.
    - Files: `backend/app/services/plan_generator.py`

20. **How does the AI Coach prevent hallucinations and medical overreach?**
    `rag.py` retrieves the top 4 chunks from curated local Markdown guides (`BAAI/bge-small-en-v1.5` + `pgvector` cosine distance), drops low-similarity chunks, injects user nutrition context, enforces non-medical coaching system rules, and returns source citations.
    - Files: `backend/app/services/rag.py`, `backend/app/services/embeddings.py`, `backend/knowledge/`

21. **Why pre-download the FastEmbed model during `docker build`?**
    Downloading ONNX weights at runtime adds ~100+ MB latency on every container cold start and risks network timeouts; baking `BAAI/bge-small-en-v1.5` into `/app/.cache/fastembed` keeps startup fast and deterministic.
    - Files: `backend/Dockerfile`, `backend/app/services/embeddings.py`

### AI Tooling, Production & Testing
22. **How does the standalone MCP server talk to FitCoach without browser cookies?**
    `mcp-server` runs over `stdio` using the official `mcp` SDK (`MCPServer`) and calls FastAPI `/internal/*` endpoints authenticated via the `X-Service-Key` header.
    - Files: `mcp-server/fitcoach_mcp/server.py`, `mcp-server/fitcoach_mcp/client.py`, `backend/app/routers/internal.py`

23. **How does n8n automate weekly user summaries?**
    A weekly schedule node fetches active user IDs from `GET /internal/users`, loops per user to fetch Part 9 `summary` & stats from `GET /internal/users/{id}/weekly-summary`, optionally polishes tone, and dispatches summary emails.
    - Files: `docker-compose.yml`, `automation/README.md`, `backend/app/services/summary.py`

24. **Why run Gunicorn with `UvicornWorker` in production instead of plain single-process Uvicorn?**
    Gunicorn manages multiple worker processes (`--workers`) for multi-core throughput and automatic worker restarts on crash/hang while each worker runs `uvicorn`'s async ASGI event loop.
    - Files: `backend/Dockerfile`, `backend/start.sh`

25. **How does CI verify database migrations, pgvector queries, and frontend contracts without real paid LLM keys?**
    `backend-ci.yml` spins up a real `pgvector/pgvector:pg16` service container, runs `alembic upgrade head`, idempotent `seed` + `ingest_knowledge`, and runs `pytest` using `LLM_PROVIDER=mock`, `EMBEDDING_PROVIDER=fake`, and mocked HTTP transports (`httpx.MockTransport`) with an 80%+ coverage gate.
    - Files: `.github/workflows/backend-ci.yml`, `backend/tests/test_e2e_journey.py`, `frontend/__tests__/integration-client.test.ts`
