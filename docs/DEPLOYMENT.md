# Deployment Guide — LifeOS AI

## 1. Local Development

### Backend (FastAPI + PostgreSQL 18 / SQLite)
```powershell
cd backend
copy .env.example .env
# Edit backend/.env with your PostgreSQL URL and GEMINI_API_KEY / OPENAI_API_KEY
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

### Web Frontend (React + Vite)
```powershell
cd web
npm.cmd install
npm.cmd run dev
```

### Mobile Companion (Expo React Native)
```powershell
cd mobile
copy .env.example .env
# Set EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:8000/api for physical Android device
npm.cmd install --legacy-peer-deps
npx.cmd expo start
```

## 2. Docker Compose (Full Stack)
```bash
docker compose up --build -d
```
- Web UI: `http://localhost:5173`
- Backend API & Swagger Docs: `http://localhost:8000/docs`
- PostgreSQL: `localhost:5432`

## 3. Cloud Deployment
- **Backend + Managed PostgreSQL (Render)**: Blueprint included at [`render.yaml`](../render.yaml). Live backend: `https://lifeos-ai-backend-2lz3.onrender.com`. Set `GEMINI_API_KEY` (or `OPENAI_API_KEY`) and `CORS_ORIGINS=https://lifeos-ai-web.vercel.app`. Render runs `alembic upgrade head` automatically via [`backend/Dockerfile`](../backend/Dockerfile).
- **Web App (Vercel)**: Root directory `web/`, build command `npm run build`, output directory `dist/`, SPA rewrites configured via [`web/vercel.json`](../web/vercel.json). Live URL: `https://lifeos-ai-web.vercel.app/` with `VITE_API_URL=https://lifeos-ai-backend-2lz3.onrender.com/api`.
- **Android APK (Expo EAS)**: Build profiles configured in [`mobile/eas.json`](../mobile/eas.json). Set `EXPO_PUBLIC_API_URL=https://lifeos-ai-backend-2lz3.onrender.com/api` and run `eas build -p android --profile preview` inside `mobile/`.
- **GitHub Actions CI**: Automated backend `pytest`, web `vitest` + `vite build`, and mobile `tsc --noEmit` run on pushes/PRs to `main` and `dev` via [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).
