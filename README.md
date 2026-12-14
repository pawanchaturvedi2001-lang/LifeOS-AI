# LifeOS AI

> **Capture Anything. Understand Everything. Never Miss Anything.**

LifeOS AI is an intelligent personal productivity ecosystem built across a **React + Vite + Tailwind CSS Web Application** and a **React Native (Expo) Android/iOS Companion**, powered by a shared **FastAPI + SQLAlchemy + Alembic + PostgreSQL** backend.

## Key Capabilities

- **Authentication & Sync**: Shared JWT auth, password reset, server-side logout revocation, profile & EN/HI preferences across web and mobile.
- **AI Personal Assistant**: Bilingual (English & Hindi) natural language understanding with Gemini / OpenAI integration (plus offline local NLU fallback), clarification prompts, and explicit confirmation before saving tasks.
- **Voice-to-Action**: Mobile microphone capture (`expo-av`) and Web Speech API input converting speech into structured tasks and reminders.
- **Smart Document Scanner**: Native mobile camera (`expo-camera`) and web upload for PDFs/images/notes with OCR extraction and user-reviewed task generation.
- **AI Daily & Weekly Planner**: Priority & deadline sorting, overdue task detection, practical focus blocks, and explicit schedule approval.
- **Location-Aware Reminders**: Battery-conscious GPS geofencing (`expo-location` + backend Haversine evaluation) with push notifications (`expo-notifications`).
- **Productivity Analytics**: Completion metrics, priority distribution, 7-day execution charts, streak tracking, and activity history.
- **Offline-First Resilience**: Local offline queues (`localStorage` on Web, `AsyncStorage` on Mobile) synced via `POST /api/tasks/sync`.

## Repository Structure

```text
LifeOS AI/
├── backend/         # FastAPI, SQLAlchemy, Alembic, JWT auth, AI, OCR, Planner, Analytics
├── web/             # React, Vite, Tailwind CSS, React Router, Axios, Recharts, Vitest
├── mobile/          # React Native, Expo Router, Camera, AV, Location, Notifications, AsyncStorage
├── docs/            # Architecture, API Reference, Deployment Guide
└── docker-compose.yml
```

## Verification Commands

- **Backend tests**: `cd backend && .\.venv\Scripts\python.exe -m pytest -v`
- **Web tests & build**: `cd web && npm.cmd run test && npm.cmd run build`
- **Mobile typecheck**: `cd mobile && npm.cmd run typecheck`

See [`docs/README.md`](docs/README.md), [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md), and [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) for complete documentation.
