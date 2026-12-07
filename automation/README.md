# FitCoach AI — n8n Automation Setup

This directory documents the n8n workflow automation for **FitCoach AI**.

## 1. Starting n8n with Docker Compose

`n8n` is configured in [docker-compose.yml](../docker-compose.yml) with:

- Persistent storage volume `n8n_data` mounted at `/home/node/.n8n`
- Port `5678` exposed on `http://localhost:5678`
- `N8N_ENCRYPTION_KEY` (override in `.env` or shell environment before production use)
- `N8N_BASIC_AUTH_ACTIVE=true` (legacy basic-auth flag kept per project spec; note that n8n v1.0+ replaced `N8N_BASIC_AUTH_*` with built-in Owner account setup on first launch at `http://localhost:5678`)

Start the stack:

```bash
docker compose up -d
```

Then open `http://localhost:5678` to finish initial owner account setup (or sign in).

---

## 2. Backend Authentication Credential (`X-Service-Key`)

The backend `/internal/*` endpoints are protected by the `X-Service-Key` header (constant-time checked against `SERVICE_API_KEY` in `backend/.env`), not user cookies.

In n8n:
1. Go to **Credentials** -> **Add Credential** -> **Header Auth**.
2. Name it `FitCoach Internal API Key`.
3. Set:
   - **Name**: `X-Service-Key`
   - **Value**: the exact `SERVICE_API_KEY` from `backend/.env`

---

## 3. Weekly Progress-Summary Workflow

Create a new workflow in n8n (and export the final built workflow JSON to `/automation/weekly-summary.json` after testing it in the UI):

### Step-by-step nodes

1. **Schedule Trigger**
   - Mode: Every Week (e.g., Sunday at `09:00` `Asia/Kolkata`).

2. **HTTP Request — Fetch Active Users**
   - Method: `GET`
   - URL: `http://backend:8000/internal/users`
   - Authentication: Generic Credential Type -> Header Auth (`FitCoach Internal API Key`)
   - Returns JSON array of active users (`id`, `email`, `name`) who logged at least one meal in the last 7 days.

3. **Split In Batches / Loop Over Items**
   - Batch Size: `1` (loops over each user object from step 2).

4. **HTTP Request — Fetch User Weekly Summary**
   - Method: `GET`
   - URL: `http://backend:8000/internal/users/{{ $json.id }}/weekly-summary`
   - Authentication: Generic Credential Type -> Header Auth (`FitCoach Internal API Key`)
   - Returns:
     - `userId`, `email`, `name`, `range`
     - `stats` (`avgKcal`, `daysOnTarget`, `currentStreak`, `bestStreak`, `workoutsCompleted`, `weightChangeKg`)
     - `summary` (Part 9 template summary string)

5. **Optional — LLM Polish Node (HTTP Request or AI Agent)**
   - Optionally pass `{{ $json.summary }}` and `{{ $json.stats }}` to your LLM provider to add 1–2 encouraging coaching sentences while keeping numbers unchanged.

6. **Send Email** (SMTP / Gmail / MailHog node)
   - **To**: `{{ $('Loop Over Items').item.json.email }}`
   - **Subject**: `Your FitCoach Weekly Progress Summary`
   - **Body**: Include `{{ $json.name }}`, `{{ $json.summary }}`, average calories (`{{ $json.stats.avgKcal }} kcal`), days on target (`{{ $json.stats.daysOnTarget }}/7`), current streak (`{{ $json.stats.currentStreak }} days`), and workouts completed (`{{ $json.stats.workoutsCompleted }}`).

---

## 4. Exporting Your Workflow

Once built and tested in the n8n editor:
- Open the workflow menu (`...`) -> **Download** and save it as `/automation/weekly-summary.json`.
