# LifeOS AI — Technical Architecture & Documentation

**Tagline:** *Capture Anything. Understand Everything. Never Miss Anything.*

## System Architecture

LifeOS AI unifies a **React + Vite + Tailwind Web App** (`web/`) and an **Expo React Native Android/iOS Companion** (`mobile/`) on top of a single **FastAPI + SQLAlchemy + Alembic + PostgreSQL** backend (`backend/`).

```text
+-----------------------+        +---------------------------+
|   React Web Client    |        |   Expo Android/iOS App    |
|  (Vite + Tailwind)    |        | (Camera, Mic, GPS, Push)  |
+-----------+-----------+        +-------------+-------------+
            |                                  |
            +---------------+------------------+
                            | REST + JWT (Axios)
                            v
               +-------------------------+
               |     FastAPI Backend     |
               |   (/api/* + /uploads)   |
               +------------+------------+
                            |
        +-------------------+-------------------+
        |                   |                   |
        v                   v                   v
+---------------+   +---------------+   +---------------+
|  PostgreSQL   |   | Gemini /      |   | Local/Cloud   |
|  (Alembic)    |   | OpenAI + NLU  |   | Doc Storage   |
+---------------+   +---------------+   +---------------+
```

## Core Modules

1. **Authentication (`backend/app/api/routes/auth.py`)**: Registration, login, server-side logout token revocation (`revoked_tokens`), password reset token flow, user profile & language preferences (`en` / `hi`).
2. **AI Personal Assistant & Voice-to-Action (`backend/app/services/ai_service.py`)**: Bilingual English/Hindi NLU powered by Gemini / OpenAI with deterministic local fallback, structured JSON extraction, clarification prompts for vague inputs, and explicit user confirmation before creating tasks/meetings/reminders.
3. **Smart Document Scanner (`backend/app/services/document_service.py`)**: Supports mobile camera captures, images (`.png`, `.jpg`, `.webp`), `.pdf`, and text notes. Extracts text via `pypdf` / Vision AI, identifies deadlines & assignments, and requires user review/confirmation before saving tasks.
4. **AI Daily & Weekly Planner (`backend/app/services/planner_service.py`)**: Prioritizes overdue and high-priority items into time-blocked focus schedules without silently mutating user commitments.
5. **Location-Aware Reminders (`backend/app/services/reminder_service.py`)**: Battery-conscious GPS geofencing (`Accuracy.Balanced` on mobile, Haversine distance evaluation on backend) without retaining raw user coordinate history.
6. **Productivity Analytics (`backend/app/services/analytics_service.py`)**: Completion %, pending/overdue counts, priority breakdown, daily streak, 7-day trend chart, and activity audit log.
7. **Cross-Device Sync (`backend/app/services/task_service.py`)**: Offline task capture queues in `localStorage` (Web) and `AsyncStorage` (Mobile) synchronized cleanly via `POST /api/tasks/sync`.
