# FitCoach — AI Fitness & Diet Coach Frontend

FitCoach is a mobile-first AI Fitness & Diet Coach web application. Users photograph meals to receive instant calorie and macronutrient estimates, edit portions, follow personalized 7-day meal and workout plans, track body weight and calorie consistency, and chat with a context-aware AI coach.

---

## Tech Stack

- **Framework:** Next.js 16+ (App Router) + React 19 + TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, `lucide-react`, `next-themes` (light + dark mode), `sonner` toasts
- **Data Fetching & State:** TanStack Query + React Context (`AuthProvider`, `UnitsProvider`)
- **Forms & Validation:** `react-hook-form` + `zod` (`@hookform/resolvers`)
- **Charts:** Recharts
- **Testing:** Vitest + React Testing Library (`@vitest/coverage-v8`) + Playwright E2E

---

## Folder Structure

```text
frontend/
├── app/
│   ├── (app)/               # Authenticated shell routes (AuthGuard + AppShell)
│   │   ├── admin/           # Admin stats + Foods CRUD (admin role only)
│   │   ├── coach/           # AI Coach chat
│   │   ├── dashboard/       # Daily calorie ring, macros, water, today's meals
│   │   ├── log-meal/        # 3-state photo upload -> analyze -> editable review
│   │   ├── meals/           # Date-navigable meal history, search, edit, delete
│   │   ├── plan/            # 7-day meal + workout plan, swap, grocery list, print
│   │   ├── profile/         # Personal info, goals/diet, units, export/delete account
│   │   └── progress/        # Weight, calorie, and macro Recharts analytics
│   ├── api-test/            # Temporary mock API smoke-test hook
│   ├── login/               # Split-screen login + demo user & demo admin buttons
│   ├── onboarding/          # 5-step onboarding wizard with live nutrition targets
│   ├── register/            # Split-screen account registration
│   ├── globals.css          # Tailwind v4 theme variables + print & reduced-motion CSS
│   ├── icon.svg             # App favicon
│   ├── layout.tsx           # Root layout (Inter font + Providers)
│   ├── not-found.tsx        # Custom 404 page
│   └── page.tsx             # Public landing page (/)
├── components/
│   ├── admin/               # AdminView, FoodFormDialog
│   ├── coach/               # CoachView, CoachMessageBubble
│   ├── dashboard/           # CalorieRing, MacroBar, WaterTracker, MealCard, Checklist
│   ├── landing/             # LandingView, LandingNavbar, LandingFaq
│   ├── meal/                # MealUploadStep, MealAnalyzingStep, DetectedFoodCard, AddFoodDialog
│   ├── meals/               # MealsView, MealHistoryCard, Detail/Edit/Delete dialogs
│   ├── plan/                # PlanView, DaySummaryCard, MealPlanCard, WorkoutPlanCard, GroceryListDialog
│   ├── profile/             # ProfileView, TargetPreviewCard, AccountTab
│   ├── progress/            # ProgressView, WeightChartCard, CaloriesChartCard, MacroSplitCard
│   └── ui/                  # shadcn/ui components
├── e2e/                     # Playwright end-to-end tests
├── lib/
│   ├── api/
│   │   ├── client.ts        # Fetch wrapper + ApiError + token storage
│   │   ├── config.ts        # NEXT_PUBLIC_USE_MOCK & NEXT_PUBLIC_API_URL
│   │   ├── index.ts         # Typed API functions switching mock vs FastAPI
│   │   └── mock.ts          # localStorage-backed mock backend
│   ├── auth.ts              # Route guard & admin role helpers
│   ├── date.ts              # Local YYYY-MM-DD date utilities
│   ├── image.ts             # Image validation (<5 MB) & 1024px client compression
│   ├── navigation.ts        # Desktop sidebar + mobile bottom tab config
│   ├── nutrition.ts         # Mifflin-St Jeor BMR, TDEE, calorie floor, macro split
│   ├── plan-utils.ts        # Diet/allergy-aware plan builder, meal swap, grocery merge
│   └── units.ts             # Metric (kg/cm) <-> Imperial (lb/ft) conversions
├── types/                   # Shared TypeScript interfaces and Zod schemas
└── __tests__/               # Vitest unit and component test suites
```

---

## Setup & Scripts

```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production Next.js bundle |
| `npm run start` | Start the production server after building |
| `npm run lint` | Run ESLint across the frontend |
| `npm run typecheck` | Run TypeScript compiler checks (`tsc --noEmit`) |
| `npm test` | Run Vitest unit and component tests |
| `npm run test:coverage` | Run Vitest with V8 coverage report (`text`, `html`, `lcov`) |
| `npm run test:e2e` | Run Playwright end-to-end tests (`e2e/fitcoach.spec.ts`) |

---

## How Mock Mode Works

When `NEXT_PUBLIC_USE_MOCK=true` (the default):

- All API calls in `lib/api/index.ts` route to `lib/api/mock.ts`, persisting state inside browser `localStorage` (`fitcoach_mock_db_v1`).
- **Artificial latency:** Standard calls simulate `400–1200ms` network delay; `analyzeMeal` simulates `~1.5s` vision analysis and returns 2–4 plausible foods with gram estimates and confidence scores.
- **Seeded catalog & history:** Includes **30 common foods** (with Indian staples such as roti, dal, paneer butter masala, rice, idli, dosa, sambar, poha, chole, curd, banana, and egg) and **30 days** of weight and calorie history for the demo user.
- **Demo accounts on `/login`:**
  - **Demo user:** `athlete@fitcoach.app` / `password123` (`role: "user"`)
  - **Demo admin:** `admin@fitcoach.app` / `admin123` (`role: "admin"`)

---

## Switching to the real backend

To connect FitCoach to a running FastAPI backend:

1. Create `frontend/.env.local` (or copy `.env.example`):

   ```env
   NEXT_PUBLIC_USE_MOCK=false
   NEXT_PUBLIC_API_URL=http://localhost:8000
   ```

2. Ensure your FastAPI server implements the REST endpoints called by `lib/api/index.ts`:
   - **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password`, `DELETE /auth/account`
   - **Profile:** `GET /profile`, `PUT /profile`
   - **Meals:** `POST /meals/analyze` (`multipart/form-data` with `file`), `POST /meals`, `GET /meals?date=YYYY-MM-DD`, `PATCH /meals/:id`, `DELETE /meals/:id`
   - **Dashboard:** `GET /dashboard/today`, `POST /dashboard/water`
   - **Plans:** `POST /plans/generate`, `GET /plans/current`
   - **Progress:** `POST /progress/weight`, `GET /progress?range=7d|30d|90d`
   - **Coach:** `GET /coach/chat`, `POST /coach/chat`, `DELETE /coach/chat`
   - **Admin:** `GET /admin/stats`, `GET /admin/foods`, `POST /admin/foods`, `PUT /admin/foods/:id`, `DELETE /admin/foods/:id`

3. Enable CORS on FastAPI for `http://localhost:3000` and return JWT bearer tokens from `/auth/login` and `/auth/register` (attached automatically as `Authorization: Bearer <token>` by `lib/api/client.ts`).
4. Restart `npm run dev` so the updated environment variables take effect.

---

## Pages & Features

| Route | Page | Key Features |
| --- | --- | --- |
| `/` | Landing Page | Sticky auth-aware navbar, live `CalorieRing` + `MacroBar` preview, 3-step workflow, 6 feature cards, sample meal scan, FAQ accordion |
| `/login` | Sign In | Split layout, `react-hook-form` + `zod`, show/hide password, demo user & demo admin quick logins |
| `/register` | Register | Password strength + confirm match validation, redirects new users to `/onboarding` |
| `/onboarding` | Onboarding | 5-step wizard (Basics, Goal, Activity, Diet & Allergies, Live Nutrition Target Review) |
| `/dashboard` | Dashboard | Greeting, streak badge, Getting Started checklist, animated `CalorieRing`, `MacroBar`s, optimistic `WaterTracker` with Undo, grouped meals + detail modal, rotating tip |
| `/log-meal` | Log Meal | Drag-and-drop + mobile camera input, 1024px resize, analyzing state, editable cards with food autocomplete & steppers, sticky remaining-kcal bar |
| `/meals` | Meal History | Prev/Next/Calendar date picker + Today, daily summary, meal-type tabs + search, details modal, reused item editor, delete with 5s Undo |
| `/plan` | Weekly Plan | Preferences dialog, 7 day tabs, `Within target` badge, meal Swap & Log, persistent workout checkboxes, merged Grocery list, Print/PDF |
| `/progress` | Progress | 7d/30d/90d tabs, 5 stat cards, Weekly Summary with Copy, Recharts Weight LineChart + goal line + Add weight modal, Calories BarChart (amber over target), Macro donut |
| `/coach` | AI Coach | Context-aware chat persisted in `localStorage`, typing indicator, prompt chips, collapsible RAG Sources, Copy & Thumbs feedback, Clear chat |
| `/profile` | Profile | Personal info, Goals & Diet, Account tab (password, JSON export, DELETE confirmation), persistent `kg/cm` ↔ `lb/ft` toggle, calorie floor warning |
| `/admin` | Admin | 403 Forbidden screen for non-admins; stats cards + searchable, paginated Foods CRUD table for admins |

---

## Screenshots

> Add captured screenshots to `frontend/public/screenshots/` when preparing your final submission/viva deck:

- `![FitCoach Dashboard](./public/screenshots/dashboard.png)` *(Placeholder: Dashboard with CalorieRing, macros, and water tracker)*
- `![FitCoach Log Meal](./public/screenshots/log-meal.png)` *(Placeholder: Editable AI meal review screen)*
- `![FitCoach Weekly Plan](./public/screenshots/weekly-plan.png)` *(Placeholder: 7-day meal and workout plan)*
- `![FitCoach Progress](./public/screenshots/progress.png)` *(Placeholder: Recharts weight, calorie, and macro charts)*
- `![FitCoach AI Coach](./public/screenshots/ai-coach.png)` *(Placeholder: AI Coach chat with Sources)*
