# TraceFlow Production Deployment Guide

## 1. Prerequisites
- Node.js `>= 20.0.0`
- MongoDB Atlas M0/dedicated replica-set cluster (required for multi-document transactions)
- GitHub repository
- Vercel account (Frontend) & Render account (Backend)
- Optional: Cloudinary account (persistent file uploads) and Resend or SMTP credentials (live email)

## 2. MongoDB Atlas Setup
1. Create a free M0 (or higher) cluster in MongoDB Atlas (Atlas clusters run as replica sets, supporting Mongoose transactions).
2. Create a database user with `readWrite` permissions on the `traceflow` database.
3. Configure Network Access (allow Render outbound IPs or `0.0.0.0/0` with strong SCRAM-SHA-256 credentials).
4. Copy the connection string into `MONGODB_URI`.

## 3. Backend Deployment (Render)
Use the included `render.yaml` blueprint or configure manually:
- **Root Directory**: `backend`
- **Build Command**: `npm ci`
- **Start Command**: `npm start` (`node src/server.js`)
- **Health Check Path**: `/api/v1/health`
- **Required Environment Variables**:
  - `NODE_ENV=production`
  - `PORT=10000` (or Render-injected `$PORT`)
  - `MONGODB_URI=<atlas-connection-string>`
  - `CLIENT_URL=https://<your-vercel-domain>.vercel.app`
  - `JWT_ACCESS_SECRET=<64-char-random-hex>`
  - `JWT_REFRESH_SECRET=<different-64-char-random-hex>`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAME_SITE=none` (required for cross-origin Vercel -> Render refresh cookies)
  - `LOG_LEVEL=info`

## 4. Frontend Deployment (Vercel)
- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing**: Handled by `frontend/vercel.json` (`rewrites` to `/index.html`).
- **Environment Variables**:
  - `VITE_API_URL=https://<your-render-service>.onrender.com/api/v1`
  - `VITE_SOCKET_URL=https://<your-render-service>.onrender.com`

## 5. CORS & Socket.IO Configuration
- Set `CLIENT_URL` on Render to your exact Vercel origin (comma-separated if multiple).
- Both Express `cors()` and Socket.IO `cors` read `env.clientUrl` with `credentials: true`.

## 6. File Storage & Email Providers (Optional)
- **File Storage**: Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Without them, files are written to local `uploads/` (ephemeral on Render!).
- **Email**: Set `RESEND_API_KEY` + `RESEND_FROM` (or `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). Without them, emails log safely in fallback mode.

## 7. Database Indexes & Initialization
- Mongoose models define compound tenant indexes (`{ organizationId: 1, ... }`) and unique indexes (`sku`, `email`, `slug`, `batchNumber`). Indexes are created automatically on startup via Mongoose.

## 8. Health-Check Verification & Rollback
- Verify `GET https://<your-render-service>.onrender.com/api/v1/health` returns `200` with `database: "connected"`.
- **Rollback**: In Render or Vercel dashboards, select the previous successful deploy and click **Rollback**.

## 9. Free-Tier Limitations
- **Render Free Tier**: Spins down after 15 minutes of inactivity (30–60s cold starts) and uses an **ephemeral filesystem** (local uploads do not persist across deploys/restarts).
- **MongoDB Atlas M0**: 512 MB storage, shared CPU/RAM, connection limit 500.
- **Vercel Hobby**: 100 GB bandwidth/month, non-commercial terms.
