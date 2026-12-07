# FitCoach Frontend Architecture

## 1. Component Tree

```text
RootLayout (app/layout.tsx)
└── Providers (components/providers.tsx)
    ├── ThemeProvider (next-themes: light / dark / system)
    ├── QueryClientProvider (TanStack Query cache)
    ├── AuthProvider (components/auth-provider.tsx)
    ├── UnitsProvider (components/units-provider.tsx)
    ├── OfflineBanner (components/offline-banner.tsx)
    ├── Toaster (components/ui/sonner.tsx)
    └── Route Views
        ├── Public Routes
        │   ├── /            -> LandingView (LandingNavbar, CalorieRing, MacroBar, LandingFaq)
        │   ├── /login       -> AuthSplitShell -> LoginForm
        │   ├── /register    -> AuthSplitShell -> RegisterForm
        │   └── /onboarding  -> AuthGuard(allowMissingProfile) -> OnboardingWizard
        └── Authenticated App Shell (app/(app)/layout.tsx)
            └── AuthGuard -> AppShell
                ├── AppSidebar (desktop left nav; Admin hidden for non-admins)
                ├── Top Header (AppLogo on mobile, ThemeToggle, UserMenu)
                ├── MobileBottomNav (4 tabs + More Sheet)
                └── Active Page View
                    ├── /dashboard -> DashboardView (GettingStartedChecklist, CalorieRing, MacroBar, WaterTracker, TodaysMeals, QuickTipCard)
                    ├── /log-meal  -> LogMealFlow (MealUploadStep, MealAnalyzingStep, MealReviewStep -> DetectedFoodCard, AddFoodDialog)
                    ├── /meals     -> MealsView (MealHistoryCard, MealHistoryDetailDialog, EditMealDialog [reuses DetectedFoodCard/AddFoodDialog], DeleteMealDialog)
                    ├── /plan      -> PlanView (DaySummaryCard, MealPlanCard, WorkoutPlanCard, GeneratePlanDialog, GroceryListDialog)
                    ├── /progress  -> ProgressView (ProgressStatsGrid, WeeklySummaryCard, WeightChartCard, CaloriesChartCard, MacroSplitCard, AddWeightDialog)
                    ├── /coach     -> CoachView (CoachMessageBubble)
                    ├── /profile   -> ProfileView (TargetPreviewCard, AccountTab)
                    └── /admin     -> AdminView (403 screen OR stats + paginated Foods table + FoodFormDialog)
```

---

## 2. Data Flow

Every network operation in FitCoach follows one strict boundary so components never call `fetch` directly:

```text
UI Component (e.g. DashboardView, LogMealFlow)
    │
    ▼  (reads/writes via TanStack Query useQuery / useMutation or AuthProvider)
React Query Cache & Auth Context
    │
    ▼  (invokes typed endpoint functions)
API Client Facade (lib/api/index.ts)
    │
    ├──[NEXT_PUBLIC_USE_MOCK !== "false"]──▶ Mock Backend (lib/api/mock.ts)
    │                                         ├── Pure math via lib/nutrition.ts & lib/plan-utils.ts
    │                                         └── Persists state in browser localStorage
    │
    └──[NEXT_PUBLIC_USE_MOCK === "false"]──▶ FastAPI Client (lib/api/client.ts)
                                              ├── Attaches Authorization: Bearer <token>
                                              └── Calls fetch(NEXT_PUBLIC_API_URL + path)
```

### Pure Logic Modules (`/lib`)
- `lib/nutrition.ts`: Mifflin-St Jeor BMR, TDEE activity multipliers (`1.2`–`1.9`), goal offsets (`-450` / `0` / `+300`), safe calorie floors (`1200` female / `1500` male), macro splits (`1.8 g/kg` protein, `25%` fat, remaining carbs), and `kcal = kcalPer100g * grams / 100`.
- `lib/plan-utils.ts`: Diet & allergy filtering, 7-day meal/workout generation, similar-calorie meal swaps, and weekly grocery aggregation.
- `lib/image.ts`: Validates JPG/PNG/WEBP `< 5 MB` and resizes images client-side to `<= 1024px`.
- `lib/auth.ts`: `isAdmin`, `needsOnboarding`, and `getAuthRedirectTarget`.
- `lib/units.ts`: Metric (`kg`, `cm`) ↔ Imperial (`lb`, `ft/in`) conversions.

---

## 3. Route Table

| Route | Route Group | Auth Guard | Role Required | Purpose |
| --- | --- | --- | --- | --- |
| `/` | Public | None (auth-aware navbar) | Any | Marketing landing page with real-component preview & FAQ |
| `/login` | Public | Redirects if signed in | Any | Email/password sign-in + demo user & demo admin logins |
| `/register` | Public | Redirects if signed in | Any | New account signup -> redirects to `/onboarding` |
| `/onboarding` | Standalone | Authenticated (`allowMissingProfile`) | Any | 5-step profile & nutrition target setup wizard |
| `/dashboard` | `(app)` | Authenticated + Profile | Any | Daily calorie ring, macros, water tracker, today's meals, checklist |
| `/log-meal` | `(app)` | Authenticated + Profile | Any | Meal photo upload/camera, AI estimation, editable macro review |
| `/meals` | `(app)` | Authenticated + Profile | Any | Date-navigable meal history, filter/search, edit, delete with Undo |
| `/plan` | `(app)` | Authenticated + Profile | Any | 7-day meal + workout schedule, swap, log, grocery list, print |
| `/progress` | `(app)` | Authenticated + Profile | Any | Weight, calorie, and macro Recharts analytics (`7d`/`30d`/`90d`) |
| `/coach` | `(app)` | Authenticated + Profile | Any | Persistent AI Coach chat with prompt chips and RAG Sources |
| `/profile` | `(app)` | Authenticated + Profile | Any | Measurements, goals/diet, units toggle, floor warning, export/delete |
| `/admin` | `(app)` | Authenticated + Profile | `admin` (403 otherwise) | Platform stats and Foods database CRUD |
| `/api-test` | Dev Hook | None (uses `api` directly) | Any | Interactive Part 2 API smoke-test console |
