# Production Deployment Guide

## 1. MongoDB Atlas
1. Create a MongoDB Atlas cluster (replica set enabled, required for Mongoose multi-document transactions).
2. Create a database user (`readWrite`) and configure Network Access.
3. Set `MONGODB_URI` in Render environment variables.

## 2. Backend — Render (`render.yaml`)
- **Root Directory:** `backend`
- **Build Command:** `npm ci`
- **Start Command:** `npm start` (`node src/server.js`)
- **Health Check:** `GET /api/v1/health`
- **Required Env Vars:** `NODE_ENV=production`, `MONGODB_URI`, `CLIENT_URL`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `COOKIE_SECURE=true`, `COOKIE_SAME_SITE=none`.
- **Free-Tier Note:** Render free tier sleeps after 15 minutes of inactivity and uses an ephemeral local filesystem — configure `CLOUDINARY_*` for persistent uploads.

## 3. Frontend — Vercel (`frontend/vercel.json`)
- **Root Directory:** `frontend`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Required Env Vars:** `VITE_API_URL=https://<render-url>/api/v1`, `VITE_SOCKET_URL=https://<render-url>`.
- SPA routing fallback is configured in `frontend/vercel.json`.

## 4. CI/CD (`.github/workflows/ci.yml`)
Runs `backend-test` (`npm ci && npm test`) and `frontend-build` (`npm ci && npm run build`) on pushes and pull requests to `main` using Node 20.
