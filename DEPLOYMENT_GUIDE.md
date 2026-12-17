# TraceFlow — Deployment Guide

## Recommended Free-Tier Stack
1. **Database**: MongoDB Atlas (M0 Free Tier — 512MB storage, shared RAM; configure IP access list or VPC peering and rotate DB user credentials).
2. **Backend**: Render (Free Web Service — spins down after 15m inactivity on free tier) or Railway (free trial/hobby credits).
3. **Frontend**: Vercel (Hobby Free Tier — automatic Vite builds, global CDN, HTTPS).

## 1. Backend Deployment (Render / Railway)
- Root directory: `server`
- Build command: `npm install`
- Start command: `npm start`
- Environment variables:
  - `NODE_ENV=production`
  - `PORT=5000` (or provider-assigned `PORT`)
  - `MONGODB_URI=<MongoDB Atlas URI>`
  - `JWT_ACCESS_SECRET=<64-char random hex>`
  - `JWT_REFRESH_SECRET=<64-char random hex>`
  - `CLIENT_URL=https://your-vercel-app.vercel.app`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none`
- Verify health endpoint: `GET https://your-api-host/api/v1/health`

## 2. Frontend Deployment (Vercel)
- Root directory: `client`
- Framework preset: `Vite`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables:
  - `VITE_API_URL=https://your-api-host/api/v1`
  - `VITE_SOCKET_URL=https://your-api-host`
- Add `vercel.json` rewrite in `client/` so SPA routes (`/dashboard`, `/products`, etc.) resolve to `/index.html`.
