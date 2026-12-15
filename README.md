<p align="center">
  <img src="docs/assets/banner.svg" alt="LifeOS AI Banner" width="100%" />
</p>

<h1 align="center">LifeOS AI</h1>

<p align="center">
  <strong>Capture Anything. Understand Everything. Never Miss Anything.</strong>
</p>

<p align="center">
  <a href="https://lifeos-ai-web.vercel.app/">Live Website</a> •
  <a href="https://lifeos-ai-backend-2lz3.onrender.com/docs">Swagger API Docs</a> •
  <a href="https://lifeos-ai-backend-2lz3.onrender.com/api/health">Backend Health</a> •
  <a href="docs/README.md">Architecture</a> •
  <a href="docs/API_REFERENCE.md">API Reference</a> •
  <a href="docs/DEPLOYMENT.md">Deployment Guide</a>
</p>

---

## Live Deployments

| Component | Platform | Live URL |
| :--- | :--- | :--- |
| **Web Application** | Vercel | https://lifeos-ai-web.vercel.app/ |
| **Backend API** | Render (Docker) | https://lifeos-ai-backend-2lz3.onrender.com |
| **API Documentation** | FastAPI Swagger UI | https://lifeos-ai-backend-2lz3.onrender.com/docs |
| **Health Endpoint** | FastAPI | https://lifeos-ai-backend-2lz3.onrender.com/api/health |
| **Database** | Render PostgreSQL 18 | Managed internal TLS connection (`pg8000`) |

---

## 1. Problem Statement

Everyday tasks, deadlines, and commitments arrive across fragmented channels—spoken thoughts, class or meeting handouts, PDFs, messages, and location-specific errands. Traditional to-do apps require manual data entry, fail to understand natural bilingual speech (such as English + Hindi/Hinglish), ignore document context, and silently leave users overwhelmed when deadlines slip.

## 2. Proposed Solution

**LifeOS AI** is a unified AI-powered personal productivity ecosystem built across a **React + Vite web application** and a **React Native (Expo) mobile companion**, backed by a single **FastAPI + PostgreSQL** core. It converts voice commands, scanned documents, and conversational natural language into structured tasks, practical time-blocked schedules, and battery-conscious location-aware reminders—while always requiring explicit user confirmation before committing AI-extracted actions.

---

## 3. Key Features

- **Authentication & Cross-Device Account**: JWT authentication, password reset token flow, server-side token revocation on logout (`revoked_tokens`), and shared language/timezone preferences (`en` / `hi`).
- **AI Personal Assistant (English & Hindi/Hinglish)**: Understands intents (`create_task`, `schedule_meeting`, `create_reminder`, `list_pending`, `plan_today`), extracts titles, dates, times, and priorities, asks clarifying questions on vague inputs, and displays a **Confirm & Save / Cancel** card before writing to PostgreSQL.
- **Voice-to-Action**: Web Speech API + `MediaRecorder` fallback on web and `expo-av` microphone capture on mobile uploading audio to `POST /api/ai/voice-to-task`.
- **Smart Document Scanner & OCR**: Mobile camera (`expo-camera` / `expo-image-picker`) and web upload for `.pdf`, `.png`, `.jpg`, `.webp`, `.txt`, and `.md` files. Extracts text via `pypdf` / Vision AI, identifies deadlines and action items, and lets users review/edit suggestions before saving.
- **AI Daily & Weekly Planner**: Prioritizes overdue and high-impact tasks into time-blocked focus schedules (`POST /api/ai/plan-day`) and a 7-day roadmap, applying schedule changes only upon explicit user approval (`POST /api/ai/apply-plan`).
- **Location-Aware & Time Reminders**: Supports scheduled `time` alerts and `location` geofences evaluated via Haversine distance (`POST /api/reminders/check-location`) with Expo push notifications and balanced GPS accuracy.
- **Productivity Analytics**: Completion rate, pending/overdue counts, active daily streak, priority distribution chart, 7-day created-vs-completed chart, and an activity audit log.
- **Offline-First Synchronization**: Queues offline tasks in `localStorage` (web) and `AsyncStorage` (mobile) and reconciles cleanly via `POST /api/tasks/sync`.

---

## 4. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Web Frontend** | React 18, Vite 5, Tailwind CSS, React Router v6, Axios, Recharts, Lucide Icons, Vitest |
| **Mobile App** | React Native, Expo SDK 52, Expo Router, `expo-camera`, `expo-av`, `expo-location`, `expo-notifications`, `AsyncStorage` |
| **Backend API** | Python 3.12+, FastAPI, SQLAlchemy 2.0, Pydantic v2, PyJWT, bcrypt, `pypdf`, Pillow, `httpx`, pytest |
| **Database & Migrations** | PostgreSQL 18 (`pg8000` driver with Render TLS support), Alembic, SQLite (local/test) |
| **AI Integration** | Google Gemini (`gemini-2.5-flash` via `x-goog-api-key`), OpenAI (optional), deterministic bilingual EN/HI local NLU fallback |
| **DevOps & Hosting** | Docker, Docker Compose, Render (`render.yaml`), Vercel (`web/vercel.json`), Expo EAS (`mobile/eas.json`), GitHub Actions CI |

---

## 5. System Architecture

```mermaid
flowchart LR
  Web["React + Vite Web App\n(Vercel)"] -->|"HTTPS + JWT (Axios)"| API["FastAPI Backend\n(Render Docker)"]
  Mobile["Expo React Native App\n(Camera, Mic, GPS, Push)"] -->|"HTTPS + JWT (Axios)"| API
  API -->|"SQLAlchemy + Alembic (pg8000)"| DB[("PostgreSQL 18\n(Render Managed DB)")]
  API -->|"JSON NLU / Vision OCR / Audio"| AI["Gemini / OpenAI\n+ Local Bilingual NLU Fallback"]
  API -->|"File Persistence"| Storage["Document Uploads\n(/uploads)"]
```

---

## 6. Project Directory Structure

```text
LifeOS-AI/
├── .github/workflows/ci.yml      # GitHub Actions CI (backend pytest, web test+build, mobile typecheck)
├── backend/
│   ├── alembic/                  # Alembic migration environment & initial schema revision
│   ├── app/
│   │   ├── api/routes/           # auth, tasks, ai, documents, reminders, analytics, notifications, health
│   │   ├── core/                 # config (env & pg8000 SSL), database, security (JWT/bcrypt), logging
│   │   ├── models/               # SQLAlchemy ORM models
│   │   ├── schemas/              # Pydantic v2 request/response schemas
│   │   ├── services/             # Business logic for AI, planner, OCR, geofencing, sync, analytics
│   │   └── main.py               # FastAPI app entry point & static uploads mount
│   ├── tests/                    # pytest integration & unit test suite (11 tests)
│   ├── Dockerfile
│   ├── .env.example
│   └── requirements.txt
├── web/
│   ├── src/
│   │   ├── api/client.js         # Axios client with VITE_API_URL normalization & JWT interceptor
│   │   ├── components/           # Responsive dark-first Layout, sidebar, mobile nav, notifications
│   │   ├── context/              # AuthContext session state
│   │   ├── pages/                # Landing, Auth, Dashboard, AI Assistant, Tasks, Planner, Documents, Analytics, Settings
│   │   ├── utils/offlineSync.js  # localStorage offline capture queue
│   │   └── test/App.test.jsx     # Vitest + React Testing Library suite (5 tests)
│   ├── vercel.json
│   └── .env.example
├── mobile/
│   ├── app/                      # Expo Router screens (Splash, Auth, Tabs, Planner, Notifications)
│   ├── src/                      # API client, AuthContext, offlineSync, locationService, notificationService
│   ├── eas.json
│   └── .env.example
├── docs/
│   ├── assets/banner.svg
│   ├── screenshots/              # Verified screenshots of the live deployed app
│   ├── API_REFERENCE.md
│   ├── DEPLOYMENT.md
│   └── README.md
├── docker-compose.yml
└── render.yaml
```

---

## 7. How the AI Assistant Works

1. **Provider Selection**: Reads `AI_PROVIDER` (`gemini` default, `openai` optional). When `GEMINI_API_KEY` is present on the backend, requests call `gemini-2.5-flash` (`v1beta`) using the `x-goog-api-key` header (never URL query parameters) with `responseMimeType: "application/json"`.
2. **Resilient Bilingual Fallback**: If no external AI key is configured or an upstream call fails, `_heuristic_nlu` in [ai_service.py](backend/app/services/ai_service.py) parses English, Hindi (Devanagari), and Hinglish commands (e.g. `"kal shaam 6 baje pitch practice karna hai"`) locally.
3. **Validation & Safety**: AI JSON outputs are sanitized via `_sanitize_extracted_task`, vague inputs trigger a clarification question (`clarification_needed: true`), and consequential actions require explicit user confirmation (`POST /api/ai/confirm`) before saving tasks or reminders.

---

## 8. Backend, API & Database

- **Interactive Docs**: `/docs` (Swagger UI) and `/redoc`
- **Health Checks**: `GET /api/health` and `GET /health`
- **Database Models** ([entities.py](backend/app/models/entities.py)): `users`, `tasks`, `reminders`, `documents`, `conversations`, `conversation_messages`, `activity_history`, `notifications`, `device_tokens`, and `revoked_tokens`.
- **Migrations**: Managed via Alembic (`backend/alembic/versions/09401c539d3f_initial_schema.py`), applied automatically on container boot (`alembic upgrade head`).
- **Render Internal PostgreSQL TLS**: [config.py](backend/app/core/config.py) normalizes `postgres://` / `postgresql://` to `postgresql+pg8000://`, strips unsupported `libpq` query params, and applies a dedicated `ssl_context` for Render internal `dpg-*` hostnames while preserving strict verification for external hosts.

Full endpoint table: [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md).

---

## 9. Installation, Environment & Running Locally

### Prerequisites
- Python 3.12+
- Node.js 20+
- PostgreSQL 16/18 (optional locally—SQLite is configured by default in `.env.example` for quick setup)

### Environment Variables

Never commit `.env` files. Copy each `.env.example` to `.env`:

| File | Key Variables | Purpose |
| :--- | :--- | :--- |
| [`backend/.env.example`](backend/.env.example) | `DATABASE_URL`, `JWT_SECRET_KEY`, `APP_ENV`, `CORS_ORIGINS`, `AI_PROVIDER`, `GEMINI_API_KEY`, `OPENAI_API_KEY` | Backend database, auth, CORS, and AI keys (backend only) |
| [`web/.env.example`](web/.env.example) | `VITE_API_URL` | Public backend API base URL for Vite frontend |
| [`mobile/.env.example`](mobile/.env.example) | `EXPO_PUBLIC_API_URL` | Backend API base URL for Android emulator (`10.0.2.2`) or LAN IP |

### Run Locally

1. **Backend**
   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\python.exe -m pip install -r requirements.txt
   copy .env.example .env
   .\.venv\Scripts\python.exe -m alembic upgrade head
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
2. **Web Application**
   ```powershell
   cd web
   npm install
   copy .env.example .env
   npm run dev
   ```
3. **Mobile Application (Expo)**
   ```powershell
   cd mobile
   npm install --legacy-peer-deps
   copy .env.example .env
   npx expo start
   ```
4. **Or via Docker Compose**
   ```bash
   docker compose up --build -d
   ```

### Run Tests & Checks
```powershell
# Backend (11 tests)
cd backend && .\.venv\Scripts\python.exe -m pytest -v

# Web (5 tests + production build)
cd web && npm run test && npm run build

# Mobile (TypeScript strict check)
cd mobile && npm run typecheck
```

---

## 10. Deployment

- **Backend + PostgreSQL (Render)**: Defined in [`render.yaml`](render.yaml) using [`backend/Dockerfile`](backend/Dockerfile). Runs `alembic upgrade head` before starting `uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}`.
- **Web Frontend (Vercel)**: Configured in [`web/vercel.json`](web/vercel.json) (`framework: vite`, `outputDirectory: dist`, SPA fallback rewrites, security headers) with `VITE_API_URL=https://lifeos-ai-backend-2lz3.onrender.com/api`.
- **Android APK (Expo EAS)**: Configured in [`mobile/eas.json`](mobile/eas.json) (`eas build --platform android --profile preview`).
- **CI Pipeline**: [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs Alembic + `pytest`, `vitest` + `vite build`, and `tsc --noEmit` on pushes and PRs to `main` and `dev`.

See [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for complete deployment steps.

---

## 11. Live Application Screenshots

All screenshots below were captured from the live deployed production website (`https://lifeos-ai-web.vercel.app/`):

| Landing Page | Dashboard |
| :---: | :---: |
| ![Landing Page](docs/screenshots/01_landing.png) | ![Dashboard](docs/screenshots/02_dashboard.png) |

| Bilingual AI Assistant (EN + HI Confirmation) | Productivity Analytics |
| :---: | :---: |
| ![AI Assistant](docs/screenshots/03_assistant.png) | ![Analytics](docs/screenshots/04_analytics.png) |

---

## 12. Future Scope

- Cloud object storage integration (Cloudinary / Supabase Storage) for persistent scanned document binaries across ephemeral container restarts.
- Automated Android APK distribution via Expo EAS (`preview` / `production` profiles).
- Background geofence monitoring via Expo TaskManager for locked-screen arrival alerts.
- Calendar two-way sync (Google Calendar / ICS export).

---

## 13. Team & Hackathon Information

- **Event**: iQOO Hackathon Submission
- **Developer**: Pawan Chaturvedi ([`@pawanchaturvedi2001-lang`](https://github.com/pawanchaturvedi2001-lang))
- **Repository**: https://github.com/pawanchaturvedi2001-lang/LifeOS-AI
