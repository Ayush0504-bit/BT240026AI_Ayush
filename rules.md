# FitCoach — Project Rules & Context

## 1. Project Overview
You are building the frontend of **FitCoach**, an AI Fitness & Diet Coach web application.
- Users photograph meals, and the AI estimates calories and macronutrients.
- The app generates personalized weekly meal plans and workout plans.

---

## 2. Locked Tech Stack (Do Not Change)
- **Framework:** Next.js 14+ (App Router) + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui (no other UI libraries)
- **Icons:** `lucide-react`
- **Charts:** Recharts
- **Server State / Data Fetching:** TanStack Query
- **Forms & Validation:** `react-hook-form` + `zod`
- **Testing:** Vitest + React Testing Library

> **Constraint:** Do not introduce any other UI component libraries or substitute any library in this stack.

---

## 3. Design System & UX Standards
- **Layout & Theme:** Mobile-first, fully responsive, supporting both light and dark mode.
- **Color Palette:**
  - Primary: Emerald / Green (`green-600` / `emerald-600`)
  - Neutrals: Slate greys (`slate-*`)
  - Warnings / Caution: Amber (`amber-*`)
  - Errors / Destructive: Red (`red-*`)
- **Visual Style:** `rounded-2xl` cards, soft shadows, generous spacing, **Inter** font.
- **Required Screen States:** Every screen must include:
  1. Loading skeletons
  2. Friendly error state with a working **Retry** action
  3. Clear, helpful empty state
- **Interactivity & Completeness:**
  - Every button, form, link, and toggle must actually work.
  - No dead buttons, no `lorem ipsum`, and no `TODO` placeholders.
- **Feedback:** Use toast notifications for success and error feedback.
- **Accessibility:** Proper `<label>` associations, visible focus rings, appropriate `aria-*` attributes, and full keyboard usability.

---

## 4. Architecture & Folder Rules
- **`/app`** — Next.js App Router pages, layouts, and route-level files.
- **`/components`** — Small, focused, reusable UI components.
- **`/lib`** — Business logic, utilities, schemas, and API client.
- **`/types`** — Shared TypeScript interfaces and types.
- **API Boundary:** All data fetching and mutations must go through the API client in `/lib/api`. Never call `fetch` inline inside components or pages.

---

## 5. Code Quality & Viva Readiness
- Write clean, well-commented, beginner-readable code.
- This is a student project that the student must understand and explain clearly in a viva — prefer straightforward, readable patterns over overly clever abstractions.
- Keep components small and single-purpose, with strict TypeScript types (avoid `any`).

---

## 6. Execution & Delivery Rules
- **Scope Discipline:** Only build what the current **PART** explicitly asks for. Do not implement features belonging to later parts.
- **End-of-Part Checklist:**
  1. Run the app and run the linter (`lint`), fixing any errors or warnings.
  2. Provide a short summary of the files created or modified.
  3. Explain how to test the completed part manually.

---

# FitCoach — Backend Rules & Context

## 1. Project Overview
You are building the backend of **FitCoach**, an AI Fitness & Diet Coach web app.
- The Next.js frontend already exists in `/frontend` (monorepo). The backend lives in `/backend`.

---

## 2. Locked Tech Stack (Do Not Change)
- **Language & Framework:** Python 3.12, FastAPI
- **ORM & Migrations:** SQLAlchemy 2.0 (synchronous, beginner-friendly), Alembic
- **Database & Vector Search:** PostgreSQL 16 + `pgvector`
- **Validation & Settings:** Pydantic v2 + `pydantic-settings`
- **Auth & Security:** `PyJWT`, `bcrypt`, `slowapi` (rate limiting)
- **HTTP, Images & Uploads:** `httpx`, `Pillow`, `python-multipart`
- **Embeddings:** `fastembed` (local embeddings)
- **Testing & Linting:** `pytest` + `pytest-cov`, `ruff`
- **Containers:** Docker + `docker-compose`

> **Constraint:** Do not substitute libraries in this stack.

---

## 3. Architecture & Folder Rules
- **Layered Flow:** `routers` (HTTP only) -> `services` (business logic) -> `repositories` (thin DB access).
- **Folders inside `/backend`:**
  - `app/core`
  - `app/models`
  - `app/schemas`
  - `app/routers`
  - `app/services`
  - `app/repositories`
  - `app/scripts`
  - `tests/`
- **Code Quality & Viva Readiness:** Keep functions small, typed, and commented for a student who must explain everything in a viva.

---

## 4. API Contract Rules (The Frontend Is the Source of Truth)
- **Check Frontend First:** Before writing any endpoint, read `/frontend/types` and `/frontend/lib/api` (especially `/frontend/lib/api/mock.ts`) and match field names, enum values, and response shapes **EXACTLY**. If something is unclear or conflicts with the prompt, follow the frontend and list the difference in your summary.
- **Serialization & Formats:**
  - JSON is `camelCase` (`Pydantic` `alias_generator=to_camel`, `populate_by_name=True`).
  - IDs are UUID strings.
  - Datetimes are ISO-8601 UTC.
  - Dates are `YYYY-MM-DD`.
- **Errors:**
  - `4xx` responses are `{"detail": "<one friendly sentence>"}` (the frontend displays it in a toast).
  - `422` validation errors are converted to `{"detail": "<first error message>", "errors": {field: message}}`.
- **Auth:**
  - JWT in HTTP-only cookies (`access_token`, `refresh_token`). The frontend sends credentials.
  - Roles: `"user"` and `"admin"`.
- **Nutrition Authority:** Nutrition numbers are **NEVER** taken from the LLM. The LLM only identifies foods and gram estimates; calories and macros are always computed server-side as `per100g * grams / 100` from the `foods` table.
- **LLM Provider:** `LLM_PROVIDER` env supports `anthropic | gemini | mock`. `"mock"` returns deterministic fake output so development and tests work with no API key and no cost.

---

## 5. Endpoint Map (Build Only What the Current PART Asks)
- **Auth:** `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/refresh`; `GET /auth/me`
- **Profile:** `GET /profile`, `PUT /profile`
- **Foods:** `GET /foods?search=&limit=`
- **Meals:** `POST /meals/analyze` (multipart), `POST /meals`, `GET /meals?date=`, `PUT /meals/{id}`, `DELETE /meals/{id}`
- **Dashboard:** `GET /dashboard/today`, `POST /water`, `DELETE /water/{id}`
- **Plans:** `POST /plans/generate`, `GET /plans/current`, `POST /plans/meals/{id}/swap`, `PATCH /plans/workouts/{id}/progress`, `POST /plans/workouts/{id}/complete`
- **Progress:** `POST /progress/weight`, `GET /progress?range=7d|30d|90d`
- **Coach:** `POST /coach/chat`, `GET /coach/history`, `DELETE /coach/history`, `POST /coach/messages/{id}/feedback`
- **Account:** `PUT /account/password`, `GET /account/export`, `DELETE /account`
- **Admin:** `GET /admin/stats`, `GET/POST /admin/foods`, `PUT/DELETE /admin/foods/{id}`
- **Other:** `GET /health`

---

## 6. Execution, Security & Delivery Rules
- **Scope Discipline:** Only do what the current PART asks. Do not build later parts.
- **Completeness:** Every endpoint gets request/response Pydantic schemas, auth where needed, and tests.
- **Secrets & Privacy:** Never commit secrets; use `.env` and `.env.example`. Never log passwords, tokens, or full photos.
- **AI Usage Log:** Do NOT write or edit the student's AI Usage Log. The student writes it.
- **End-of-Part Checklist:** At the end of each part, run `ruff` and `pytest`, fix failures, then summarize files created and how to test it manually in Swagger (`/docs`).
