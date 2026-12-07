# FitCoach Database ER Diagram

```mermaid
erDiagram
    users ||--o| profiles : has
    users ||--o{ meal_logs : logs
    users ||--o{ water_logs : tracks
    users ||--o{ progress_entries : records
    users ||--o{ weekly_plans : owns
    users ||--o{ chat_messages : sends

    meal_logs ||--|{ meal_items : contains
    foods ||--o{ meal_items : references

    weekly_plans ||--|{ plan_days : includes
    plan_days ||--|{ plan_meals : schedules
    plan_days ||--o| workouts : assigns

    users {
        uuid id PK
        string email UK
        string password_hash
        string name
        string role
        datetime created_at
    }

    profiles {
        uuid id PK
        uuid user_id FK,UK
        int age
        string gender
        float height_cm
        float weight_kg
        float goal_weight_kg
        string activity_level
        string goal
        string diet_type
        text_array allergies
        string units
        string timezone
        int target_kcal
        int target_protein
        int target_carbs
        int target_fat
        datetime updated_at
    }

    foods {
        uuid id PK
        string name
        string name_normalized UK
        string category
        string source
        float kcal_100g
        float protein_100g
        float carbs_100g
        float fat_100g
        float default_serving_grams
        datetime created_at
    }

    meal_logs {
        uuid id PK
        uuid user_id FK
        string photo_url
        string meal_type
        datetime logged_at
        float total_kcal
        float total_protein
        float total_carbs
        float total_fat
        datetime created_at
    }

    meal_items {
        uuid id PK
        uuid meal_log_id FK
        uuid food_id FK
        string name
        float grams
        float kcal
        float protein
        float carbs
        float fat
        float confidence
    }

    water_logs {
        uuid id PK
        uuid user_id FK
        int amount_ml
        datetime logged_at
    }

    progress_entries {
        uuid id PK
        uuid user_id FK
        float weight_kg
        date entry_date
        string note
        datetime created_at
    }

    weekly_plans {
        uuid id PK
        uuid user_id FK
        date start_date
        string status
        json targets_snapshot
        datetime created_at
    }

    plan_days {
        uuid id PK
        uuid plan_id FK
        int day_index
        float total_kcal
    }

    plan_meals {
        uuid id PK
        uuid plan_day_id FK
        string meal_type
        string title
        text description
        json items
        float kcal
        float protein
        float carbs
        float fat
    }

    workouts {
        uuid id PK
        uuid plan_day_id FK,UK
        string title
        string focus
        int duration_min
        bool is_rest_day
        json exercises
        json completed_indexes
        datetime completed_at
    }

    knowledge_chunks {
        uuid id PK
        string title
        text content
        vector_384 embedding
        datetime created_at
    }

    chat_messages {
        uuid id PK
        uuid user_id FK
        string role
        text content
        json sources
        string feedback
        datetime created_at
    }
```
