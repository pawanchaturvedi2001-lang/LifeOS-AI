# LifeOS AI

> **Capture Anything. Understand Everything. Never Miss Anything.**

LifeOS AI is an intelligent personal productivity ecosystem spanning a **React + Vite web application** and a **React Native (Expo) Android/iOS mobile application**, unified by a **FastAPI + PostgreSQL + Alembic** backend and powered by **Gemini / OpenAI** natural language understanding, voice-to-action, OCR document scanning, smart daily planning, location-aware geofence reminders, and productivity analytics.

## Repository Structure

```text
LifeOS AI/
├── backend/         # FastAPI, SQLAlchemy, Alembic, JWT auth, AI, OCR, Planner, Analytics
├── web/             # React, Vite, Tailwind CSS, React Router, Axios web application
├── mobile/          # React Native, Expo Router, Camera, Voice, GPS, Offline Sync mobile app
├── docs/            # Architecture, API specification, Deployment & Demo guides
└── docker-compose.yml
```

## Quick Start

1. **Backend**: See [`backend/README.md`](backend/README.md) or configure `backend/.env` from `backend/.env.example`.
2. **Web**: Run `npm install && npm run dev` inside `web/`.
3. **Mobile**: Run `npm install && npx expo start` inside `mobile/`.

Full documentation is maintained in [`docs/`](docs/README.md).
