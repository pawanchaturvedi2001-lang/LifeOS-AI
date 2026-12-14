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
- **Backend + PostgreSQL**: Deploy `backend/Dockerfile` to Render, Railway, or Fly.io with managed PostgreSQL (`DATABASE_URL`), `JWT_SECRET_KEY`, `GEMINI_API_KEY`, and `CORS_ORIGINS`.
- **Web App**: Deploy `web/` to Vercel or Netlify (`npm run build`, output `dist/`, `VITE_API_URL=https://your-api-domain/api`).
- **Android APK**: Run `eas build -p android --profile preview` inside `mobile/`.
