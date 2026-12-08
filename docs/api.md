# FitCoach AI — REST API Reference

Machine-readable OpenAPI 3.1 schema: [`docs/openapi.json`](./openapi.json) (interactive Swagger UI at `/docs`).

## Conventions

- **Authentication**: Browser requests authenticate via first-party HTTP-only cookies (`access_token`, `refresh_token`) proxied through Next.js `/api/*`. Automated tools (`/internal/*`) authenticate via `X-Service-Key`.
- **Timezone Header**: Endpoints dealing with calendar days (`meals`, `dashboard`, `water`, `plans`, `progress`) accept optional `X-Timezone` (IANA name, e.g. `Asia/Kolkata`).
- **Errors**: Standardized `{"detail": "<message>"}` (or Pydantic validation error list on HTTP `422`).
- **Rate Limits**: Applied via `slowapi` (stricter limits on `/auth/*`, `/meals/analyze`, `/plans/generate`, `/coach/chat`).

## Endpoints

### Health
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Verify API liveness and database connectivity (`SELECT 1`) |

### Authentication & Profile
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Register user, issue `access_token` + `refresh_token` cookies |
| `POST` | `/auth/login` | Public | Verify credentials and issue cookies |
| `POST` | `/auth/logout` | Public/Cookie | Clear authentication cookies |
| `POST` | `/auth/refresh` | Refresh cookie | Issue fresh access token cookie |
| `GET` | `/auth/me` | Cookie | Return signed-in user summary and `hasProfile` flag |
| `GET` | `/profile` | Cookie | Get user's profile and computed targets (`404` before onboarding) |
| `PUT` | `/profile` | Cookie | Upsert profile and recompute BMR, TDEE, and daily macro targets |

### Foods & Meals
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/foods` | Cookie | Search food catalog (`?search=&limit=`, max 25) returning per-100g nutrition |
| `POST` | `/meals/analyze` | Cookie | Validate/resize uploaded photo, run AI vision + `match_food`, return draft |
| `GET` | `/meals` | Cookie | List logged meals for `?date=YYYY-MM-DD` in user timezone |
| `POST` | `/meals` | Cookie | Save meal while recomputing all calories/macros from `foods` |
| `PUT` | `/meals/{meal_id}` | Cookie | Replace meal items/type and recompute nutrition totals |
| `DELETE` | `/meals/{meal_id}` | Cookie | Delete own meal log (`404` for non-owned records) |

### Dashboard & Hydration
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/dashboard/today` | Cookie | Aggregated daily targets, eaten totals, remaining kcal, water, streak, and meals |
| `POST` | `/water` | Cookie | Log hydration event `{ amountMl }` (1–2000 ml) and return daily total |
| `DELETE` | `/water/{water_id}` | Cookie | Undo/delete own water log entry (`404` otherwise) |

### Weekly Plans & Workouts
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/plans/generate` | Cookie | Generate, validate, and activate a 7-day meal + workout plan (with DB fallback) |
| `GET` | `/plans/current` | Cookie | Fetch currently active weekly plan (`404` if none generated) |
| `POST` | `/plans/meals/{plan_meal_id}/swap` | Cookie | Swap a planned meal for a similar-calorie diet/allergy-safe alternative |
| `PATCH` | `/plans/workouts/{workout_id}/progress` | Cookie | Persist checked exercise indexes (`{ completedIndexes }`) |
| `POST` | `/plans/workouts/{workout_id}/complete` | Cookie | Idempotently mark a planned workout completed (`completedAt`) |

### Progress & Analytics
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/progress/weight` | Cookie | Upsert one weight check-in per calendar day (`30–300 kg`) |
| `GET` | `/progress` | Cookie | Return weight trend, zero-filled daily nutrition, stats, and summary (`?range=7d\|30d\|90d`) |

### AI Coach (RAG)
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `POST` | `/coach/chat` | Cookie | Embed question, retrieve top `pgvector` guides, and reply with citations |
| `GET` | `/coach/history` | Cookie | Return last 50 chronological chat messages |
| `DELETE` | `/coach/history` | Cookie | Clear user's coach chat history |
| `POST` | `/coach/messages/{message_id}/feedback` | Cookie | Submit `"up"` or `"down"` feedback on a coach reply |

### Account & Admin
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `PUT` | `/account/password` | Cookie | Verify `currentPassword` and update password hash |
| `GET` | `/account/export` | Cookie | Download personal profile, meals, water, weights, plans, and chats as JSON |
| `DELETE` | `/account` | Cookie | Permanently delete user + cascade data (`{ confirm: "DELETE" }`) and clear cookies |
| `GET` | `/admin/stats` | Admin | Platform user/meal/plan/food counts and 14-day daily signup counts |
| `GET` | `/admin/foods` | Admin | Search and paginate food database (`?search=&page=&pageSize=`) |
| `POST` | `/admin/foods` | Admin | Add catalog food (`409` on duplicate normalized name) |
| `PUT` | `/admin/foods/{food_id}` | Admin | Update catalog food |
| `DELETE` | `/admin/foods/{food_id}` | Admin | Delete catalog food (preserves `meal_items` with `food_id = NULL`) |

### Internal Automation & MCP API (`X-Service-Key`)
| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/internal/users` | `X-Service-Key` | Users who logged at least one meal in the last 7 days |
| `GET` | `/internal/users/{user_id}/weekly-summary` | `X-Service-Key` | User's 7-day progress stats and weekly summary text |
| `GET` | `/internal/users/{user_id}/daily-summary` | `X-Service-Key` | User's today summary (`DashboardTodayResponse`) |
| `POST` | `/internal/users/{user_id}/meals` | `X-Service-Key` | Log a meal by food name and grams using `match_food` |
| `GET` | `/internal/nutrition` | `X-Service-Key` | Match food name and compute portion calories/macros for MCP tools |
