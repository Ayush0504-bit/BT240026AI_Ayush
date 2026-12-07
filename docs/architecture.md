# FitCoach AI — System Architecture & Data Flows

## 1. High-Level System Architecture

```mermaid
flowchart LR
    Browser["Browser (Next.js App Router + React Query)"] -->|"/api/* & /uploads/* (First-party cookies)"| NextProxy["Next.js Server (next.config.ts rewrites)"]
    NextProxy -->|"BACKEND_URL (HTTP/HTTPS)"| FastAPI["FastAPI Backend (Gunicorn + Uvicorn workers)"]
    FastAPI --> Postgres["PostgreSQL + pgvector + pg_trgm"]
    FastAPI --> LLM["LLM Provider (Gemini / Anthropic / Mock)"]
    FastAPI --> USDA["USDA FoodData Central API"]
    FastAPI --> Storage["Media Storage (Cloudinary / Local /uploads)"]
    MCPClient["MCP Client (Claude / Cursor / IDE)"] -->|"stdio"| MCPServer["/mcp-server (MCPServer SDK)"]
    MCPServer -->|"X-Service-Key (/internal/*)"| FastAPI
    N8N["n8n Scheduler (Weekly Cron)"] -->|"X-Service-Key (/internal/*)"| FastAPI
```

---

## 2. Meal Photo Analysis & Logging Pipeline (`POST /meals/analyze` → `POST /meals`)

```mermaid
flowchart TD
    Upload["User uploads JPEG/PNG/WebP image"] --> Validate["Validate MIME, magic bytes, 5 MB limit, and resize to max 1024px (Pillow)"]
    Validate --> Store["StorageBackend saves photo (Cloudinary or /uploads)"]
    Store --> VisionLLM["LLMClient.analyze_image() asks for strict JSON items"]
    VisionLLM --> Parse{"Valid Pydantic JSON?"}
    Parse -->|"No (retry once)"| VisionLLM
    Parse -->|"Still invalid"| Err502["Return friendly 502 error"]
    Parse -->|"Yes"| Match["For each item: match_food(db, name)"]
    Match --> Tier1["1. Exact normalized match"]
    Tier1 -->|"Miss"| Tier2["2. pg_trgm similarity above threshold"]
    Tier2 -->|"Miss & USDA_API_KEY set"| Tier3["3. USDA FoodData Central lookup & cache in foods"]
    Tier1 & Tier2 & Tier3 --> Calc["Compute kcal & macros server-side using calculate_item(food, grams)"]
    Match -->|"All miss"| Unmatched["Mark unmatched=true with lowered confidence"]
    Calc & Unmatched --> Review["Return Draft + per-100g values to Review UI (client rescales grams live)"]
    Review -->|"Confirm & Save"| SaveMeal["POST /meals recomputes verified totals server-side and saves MealLog + MealItem rows"]
```

---

## 3. Weekly Plan Generation, Validation & Deterministic Fallback (`POST /plans/generate`)

```mermaid
flowchart TD
    Req["User Profile + Options (cuisine, workoutDays, equipment)"] --> Mode{"LLM_PROVIDER == mock?"}
    Mode -->|"Yes"| Fallback["Build deterministic 7-day plan from foods catalog"]
    Mode -->|"No"| Prompt["LLMClient.generate_json() produces 7 days x 4 meals + workouts"]
    Prompt --> ServerMath["Resolve every ingredient via match_food() and compute calories/macros server-side"]
    ServerMath --> Validate["Validate: JSON schema, day kcal within +/-10% target, no allergens, diet rules, unknown tolerance"]
    Validate -->|"Pass"| Save["Archive prior active plan and save WeeklyPlan + PlanDay + PlanMeal + Workout"]
    Validate -->|"Fail & attempts < 3"| Feedback["Feed exact validation failures back into prompt and regenerate"]
    Feedback --> Prompt
    Validate -->|"Fail after 2 retries"| Fallback
    Fallback --> Save
```

---

## 4. Retrieval-Augmented AI Coach (`POST /coach/chat`)

```mermaid
flowchart TD
    Guides["15 Markdown nutrition/fitness guides (/backend/knowledge)"] --> Chunk["Chunk (400-600 chars with overlap) + BAAI/bge-small-en-v1.5 (384-d)"]
    Chunk --> VectorDB["Store KnowledgeChunk rows with pgvector HNSW cosine index"]

    Question["User submits coaching question (max 500 chars)"] --> EmbedQ["EmbeddingClient.embed_query(question)"]
    EmbedQ --> Cosine["Fetch top 4 chunks by cosine distance & drop below threshold"]
    Cosine --> Context["Load user profile targets, today's consumed macros, & recent weight trend"]
    Context --> Prompt["Combine system rules + user context + retrieved chunks + recent chat history"]
    Prompt --> Answer["LLMClient generates grounded response (concise, no medical claims)"]
    Answer --> SaveChat["Persist User + Assistant ChatMessage rows with sources JSON"]
```
