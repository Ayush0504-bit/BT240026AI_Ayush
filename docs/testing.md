# FitCoach AI — Testing Strategy & Latest Results

## 1. Test Pyramid & Isolation

- **Backend (`/backend/tests`)**: FastAPI `TestClient` + rolled-back SQLAlchemy sessions (`test_engine` + transaction savepoints). External dependencies use deterministic test doubles:
  - `LLM_PROVIDER=mock` and mocked `httpx.MockTransport` for Gemini/Anthropic/USDA calls (zero real external API calls)
  - `EMBEDDING_PROVIDER=fake` for deterministic offline RAG vectors
  - `STORAGE_BACKEND=local` for uploaded meal image tests
- **Frontend (`/frontend/__tests__`)**: Vitest + Testing Library (`jsdom`) testing client-side calorie/macro math (`lib/nutrition.ts`), component behavior (`CalorieRing`, `MealReviewStep`, `MealsView`, `PlanView`, `CoachView`, `ProgressView`, `ProfileView`, `AdminView`), mock-mode API parity, and real-mode cookie/refresh/error HTTP client (`__tests__/integration-client.test.ts`).
- **MCP Server (`/mcp-server/tests`)**: Pytest using `httpx.MockTransport` and `MCPServer.list_tools` verification.

---

## 2. How to Run

### Backend (`backend/`)
```bash
ruff check .
ruff format --check .
pytest -v --cov=app --cov-report=term-missing
pytest --cov=app.services --cov-report=term-missing
```

### Frontend (`frontend/`)
```bash
npm run typecheck
npm run lint
npm test
npm run test:coverage
```

### MCP Server (`mcp-server/`)
```bash
ruff check .
ruff format --check .
pytest -v
```

---

## 3. Latest Observed Results

- **Backend Pytest Suite**: **`123 passed`** (0 failed, 0 skipped), **`94%`** overall `app/` coverage (`3,073` statements, `180` missed)
  - Includes [`test_e2e_journey.py`](../backend/tests/test_e2e_journey.py) covering the end-to-end API flow (`register -> profile -> analyze -> save -> dashboard/water -> plan generate/swap/workout -> weight/progress -> RAG coach + feedback -> export -> logout`).
- **Backend Services Layer (`app/services`)**: **`92%`** coverage (`1,507` statements, `122` missed; requirement: `> 80%`):
  - `account_service.py`: `100%`
  - `coach_service.py`: `100%`
  - `health_service.py`: `100%`
  - `internal_service.py`: `100%`
  - `meal_service.py`: `99%`
  - `dashboard_service.py`: `99%`
  - `plan_service.py`: `99%`
  - `progress_service.py`: `99%`
  - `nutrition_lookup.py`: `98%`
  - `targets.py`: `98%`
  - `admin_service.py`: `95%`
  - `summary.py`: `93%`
  - `vision.py`: `93%`
  - `profile_service.py`: `92%`
  - `rag.py`: `92%`
  - `plan_generator.py`: `91%`
  - `auth_service.py`: `90%`
- **Backend Ruff**: `ruff check .` and `ruff format --check .` passed (`120` files clean).
- **Frontend (`frontend/`)**:
  - `npm run typecheck`: passed (`0` errors)
  - `npm run lint`: passed (`0` errors, `0` warnings)
  - `npm test` (Vitest): **`61 passed`** across `13` test files (`0` failed)
  - `npm run build` (`NEXT_PUBLIC_USE_MOCK=false`, `NEXT_PUBLIC_API_URL=/api`): passed across all `17` App Router routes
- **MCP Server (`mcp-server/`)**: `ruff` clean (`5` files), **`3 passed`** in `test_mcp_tools.py`.
- **Full-Stack Proxy Smoke Check**: All `12` steps in [`integration-checklist.md`](./integration-checklist.md) passed end-to-end through `http://127.0.0.1:3000/api/*` → FastAPI (`LLM_PROVIDER=mock`, `EMBEDDING_PROVIDER=fake`).
