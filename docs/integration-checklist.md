# FitCoach AI — Full-Stack Integration Smoke-Test Checklist

Run this checklist with `NEXT_PUBLIC_USE_MOCK=false`, `NEXT_PUBLIC_API_URL=/api`, and `BACKEND_URL=http://localhost:8000`.

## End-to-End Flow

1. **Register (`/register`)**
   - [x] Create a fresh user account (`POST /api/auth/register` -> `201`).
   - [x] Verify first-party HTTP-only cookies (`access_token`, `refresh_token`) are set and user redirects to `/onboarding`.
2. **Onboarding (`/onboarding`)**
   - [x] Complete age, gender, height, weight, goal, activity level, diet type, and allergies (`PUT /api/profile` -> `200`).
   - [x] Confirm server computes BMR, TDEE, and macro targets and redirects to `/dashboard`.
3. **Dashboard (`/dashboard`)**
   - [x] Verify greeting, calorie ring, macro bars, streak count, and water tracker load from `GET /api/dashboard/today`.
   - [x] Log `+250 ml` water (`POST /api/water` -> `200`) and click **Undo** (`DELETE /api/water/{id}` -> `200`).
4. **Photo Analysis & Save Meal (`/log-meal`)**
   - [x] Upload a `.jpg`/`.png`/`.webp` meal photo (`POST /api/meals/analyze` -> `200`).
   - [x] Adjust grams on a detected item and verify instant client-side calorie/macro recalculation using per-100g values.
   - [x] Add an item manually via food autocomplete (`GET /api/foods?search=...`).
   - [x] Click **Save meal** (`POST /api/meals` -> `201`) and return to `/dashboard`.
5. **Dashboard Updates (`/dashboard`)**
   - [x] Confirm consumed kcal, macro bars, and Today's Meals reflect the saved meal.
6. **Meal History Edit & Delete with Undo (`/meals`)**
   - [x] View logged meals (`GET /api/meals?date=YYYY-MM-DD`).
   - [x] Edit meal type or portion grams (`PUT /api/meals/{id}` -> `200`).
   - [x] Delete a meal (`DELETE /api/meals/{id}` -> `200`) and click **Undo** to restore it (`POST /api/meals` -> `201`).
7. **Weekly Plan (`/plan`)**
   - [x] Generate a 7-day plan (`POST /api/plans/generate` -> `200`).
   - [x] Swap a meal (`POST /api/plans/meals/{id}/swap` -> `200`) and verify totals update.
   - [x] Tick workout exercises (`PATCH /api/plans/workouts/{id}/progress` -> `200`) and mark workout complete (`POST /api/plans/workouts/{id}/complete` -> `200`).
8. **Weight & Progress Charts (`/progress`)**
   - [x] Add a weight entry (`POST /api/progress/weight` -> `200`).
   - [x] Verify weight trend line, calorie bar chart, macro split donut, stats cards, and weekly summary across `7d` / `30d` / `90d` (`GET /api/progress?range=...`).
9. **AI Coach Chat (`/coach`)**
   - [x] Send a question (`POST /api/coach/chat` -> `200`), view RAG sources, and submit thumbs-up/down feedback (`POST /api/coach/messages/{id}/feedback`).
   - [x] Reload page to verify history persists (`GET /api/coach/history`) and test **Clear chat** (`DELETE /api/coach/history`).
10. **Profile Update & Data Export (`/profile`)**
    - [x] Update profile preferences (`PUT /api/profile` -> `200`) and verify recomputed targets.
    - [x] Click **Export my data** (`GET /api/account/export` -> `200`) and verify JSON file downloads.
11. **Logout & Token Refresh (`/login`)**
    - [x] Log out (`POST /api/auth/logout`) and confirm protected routes redirect to `/login`.
12. **Admin Login & Foods CRUD (`/admin`)**
    - [x] Sign in as admin (`admin@fitcoach.app` / `Admin@1234` in live backend mode).
    - [x] Verify stats (`GET /api/admin/stats`) and create, search, edit, and delete a food item (`POST`/`GET`/`PUT`/`DELETE /api/admin/foods`).

## Latest Automated Verification Log

- Verified all 12 Next.js SSR routes (`/`, `/login`, `/register`, `/onboarding`, `/dashboard`, `/log-meal`, `/meals`, `/plan`, `/progress`, `/coach`, `/profile`, `/admin`) returned `200 OK` and all 12 smoke-test API/proxy flows passed end-to-end through `http://127.0.0.1:3000/api/*` and `/uploads/*` against FastAPI (`LLM_PROVIDER=mock`, `EMBEDDING_PROVIDER=fake`, SQLite local DB, `X-Timezone: Asia/Kolkata`, first-party cookies + `/api/auth/refresh` verified).
- Frontend Vitest suite (`61` tests across `13` files, including live `use-mock=false` HTTP/cookie/refresh client tests and instant gram scaling tests), TypeScript check (`tsc --noEmit`), ESLint (`0` errors, `0` warnings), and `next build` all passed cleanly.
