# FitCoach Backend Security Architecture

This document summarizes the security protections built into the FitCoach backend in plain language.

## 1. Authentication & Sessions
- **Password hashing (`bcrypt`):** Passwords are never stored or returned in plaintext. Every password is salted and hashed with `bcrypt`. Changing a password via `PUT /account/password` requires verifying the current password first.
- **HTTP-only JWT cookies:** Short-lived `access_token` cookies (default 30 minutes) and `refresh_token` cookies (default 7 days) are set with `HttpOnly=True` so browser JavaScript cannot read them via XSS. `COOKIE_SECURE` and `COOKIE_SAMESITE` come from environment configuration.
- **Typed JWT claims:** Tokens carry a `"type"` claim (`"access"` vs `"refresh"`) so refresh cookies cannot be substituted for API access tokens.
- **No user enumeration:** `POST /auth/login` returns the same `401 "Invalid email or password"` error whether an email is unknown or the password is wrong.
- **Fail-fast production secrets:** `Settings` refuses to start when `ENVIRONMENT=prod` uses empty or placeholder `SECRET_KEY` values.

## 2. Authorization & Data Isolation
- **Strict user scoping:** Every personal resource query (`profile`, `meals`, `water`, `plans`, `progress`, `coach`, `account`) filters directly by `current_user.id`.
- **404 instead of 403 for others' records:** Attempting to read, modify, or delete another user's meal, water entry, plan meal, workout, or chat message returns `404 Not Found` so attackers cannot probe whether a UUID belongs to another account.
- **Admin RBAC (`require_admin`):** Every `/admin/*` route enforces `role == "admin"` and returns `403 Forbidden` to regular users (`401 Unauthorized` when signed out).
- **Safe responses & exports:** No API endpoint or `/account/export` payload ever includes `password_hash`, JWT secrets, or third-party API keys.

## 3. Input Validation & Upload Safety
- **Pydantic v2 validation:** All JSON bodies and query parameters enforce strict ranges (`age`, `heightCm`, `weightKg`, `grams`, `kcalPer100g <= 900`, `amountMl 1..2000`, `message 1..500 chars`). All `422` validation errors are normalized into `{ "detail": "...", "errors": {...} }`.
- **Server-side nutrition math:** Calories and macros are never trusted from the browser or LLM outputs; they are always computed server-side from verified `foods` records.
- **Request size guard:** Middleware rejects HTTP requests whose `Content-Length` exceeds `6 MB` with `413` before buffering large uploads into memory.
- **Photo inspection & EXIF stripping:** Uploaded meal photos must pass **magic-byte signature checks** (JPEG, PNG, or WebP — extensions alone are ignored) and a `5 MB` file cap. Pillow re-encodes every image capped at `1280px`, stripping EXIF and GPS location metadata before storage.

## 4. Network, Rate Limiting & AI Guardrails
- **Security headers:** Every HTTP response sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **CORS allowlist:** `CORSMiddleware` only permits configured frontend origins (`CORS_ORIGINS`), explicit HTTP methods, and explicit headers with `allow_credentials=True`.
- **Rate limiting (`slowapi`):** All endpoints inherit a global `120/minute` per-IP default limit, with tighter limits on `POST /auth/register` (`10/minute`), `POST /auth/login` (`10/minute`), `POST /meals/analyze` (`10/minute`), `POST /plans/generate` (`10/minute`), and `POST /coach/chat` (`20/minute`).
- **AI safety & calorie floors:** The AI Coach refuses extreme restriction / eating-disorder / medical diagnosis queries with a professional care redirect, enforces gender calorie floors (`1200` / `1500` kcal), and never logs secrets, passwords, tokens, or raw uploaded images.
- **Non-root container execution:** The backend `Dockerfile` runs Uvicorn under a dedicated unprivileged `appuser`.
