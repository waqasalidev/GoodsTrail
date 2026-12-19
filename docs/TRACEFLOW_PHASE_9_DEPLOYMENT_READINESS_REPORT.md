# TraceFlow — Phase 9 Production Deployment Readiness Report

**Audit Mode**: Read-only code, configuration, and build audit (`main` commit `1aacddb`). No cloud services were provisioned and no application source files were modified.

---

## 1. Executive Summary & Readiness Score
- **Overall Deployment Readiness Score**: **92 / 100 — READY FOR CLOUD CONFIGURATION**
- TraceFlow's monorepo (`frontend/` on **Vercel**, `backend/` on **Render**, **MongoDB Atlas**) is architecturally and technically ready for production deployment. All required build, SPA rewrite, host binding (`0.0.0.0`), graceful shutdown, MongoDB retry/transaction, and CORS/Socket.IO mechanisms are implemented. Remaining items are external cloud account/secret configurations and optional persistent storage (`CLOUDINARY_*`).

---

## 2. Component Classification Matrix

| Component | Status | Evidence & Notes |
|---|---|---|
| Monorepo & Lockfiles | **READY** | `package.json`, `backend/package-lock.json`, `frontend/package-lock.json`, `.gitignore` excludes `.env`, `uploads/`, `dist/`. |
| Vercel Frontend Build & SPA Routing | **READY** | `frontend/vite.config.js` (`outDir: dist`, `sourcemap: false`, `manualChunks` all `< 410 kB`), `frontend/vercel.json` (`rewrites` to `/index.html` for `/employee/*`, `/store/:organizationSlug`, etc.). |
| Render Backend Runtime & Health | **READY** | `render.yaml` (`rootDir: backend`, `npm ci`, `npm start`, `healthCheckPath: /api/v1/health`), `backend/package.json` (`engines.node: >=20.0.0`), `server.js` binds `0.0.0.0` with 10s `SIGTERM` shutdown. |
| Cross-Origin Cookies & CORS | **NEEDS CONFIGURATION** | `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` are required for Vercel → Render `HttpOnly` refresh cookies (`Path=/api/v1/auth`). CORS reads `CLIENT_URL` with `credentials: true`. *(Minor note: `clearCookie` in `auth.controller.js` omits `sameSite`/`secure` options; custom subdomain e.g. `api.domain.com` + `app.domain.com` is recommended for strictest Safari ITP compatibility).* |
| Socket.IO Production Config | **READY** | `backend/src/sockets/index.js` shares Express HTTP server, enforces `CLIENT_URL` CORS + JWT + `Membership`, and `frontend/src/services/socket.js` uses `VITE_SOCKET_URL` with `withCredentials: true` and auto-reconnect. |
| MongoDB Atlas & Transactions | **NEEDS CONFIGURATION** | `config/db.js` retries 3x with backoff; `transaction.js` uses replica-set transactions (Atlas M0+ supported). Requires Atlas user, `MONGODB_URI`, and Render egress IP / `0.0.0.0/0` Network Access allowlist. *(Live Atlas connection from local machine previously showed IP whitelist needed in Atlas Network Access).* |
| File Storage (Render Ephemeral Disk) | **NEEDS CONFIGURATION** | `storage.service.js` falls back to `local` disk if `CLOUDINARY_*` vars are empty. **Render's local filesystem is ephemeral**—persistent production uploads require `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. |
| Email Delivery (Resend / SMTP) | **NEEDS CONFIGURATION** | `utils/email.js` runs safely in fallback mode without crashing if unconfigured; live email requires `RESEND_API_KEY` or `SMTP_*`. |
| Security & Secrets Hygiene | **READY** | `env.js` throws on missing `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, or `MONGODB_URI` in `production`; no secrets in Git; `helmet()`, rate limiting, `$`/`.` sanitizer, and sanitized production errors verified. |

---

## 3. Exact Vercel & Render Deployment Settings

### Vercel (Frontend)
- **Root Directory**: `frontend`
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **Env Vars**: `VITE_API_URL`, `VITE_SOCKET_URL`

### Render (Backend)
- **Root Directory**: `backend`
- **Build Command**: `npm ci`
- **Start Command**: `npm start` (`node src/server.js`)
- **Health Check Path**: `/api/v1/health`
- **Env Vars**: See [TRACEFLOW_PRODUCTION_ENV_TEMPLATE.md](file:///d:/TraceFlow/docs/TRACEFLOW_PRODUCTION_ENV_TEMPLATE.md)

---

## 4. Free-Tier Limitations & Production Risks
1. **Render Free Tier**: Spins down after 15 minutes of inactivity (30–60s cold starts on first request/Socket.IO handshake) and resets local disk on every deploy/restart.
2. **Socket.IO Single-Instance**: `sockets/index.js` uses in-memory adapter (works cleanly on single Render instance; horizontal multi-instance scaling would require Redis adapter).
3. **MongoDB Atlas M0**: 512 MB storage, shared RAM/vCPU, 500 max connections.
4. **Synchronous Exports**: CSV/PDF report exports are capped at `MAX_EXPORT_ROWS = 5000` to protect Node memory.

---

## 5. Verification Results (Audit Baseline)
- `npm run test:backend`: **21/21 test files passed, 103/103 tests passed**
- `npm run build`: **Passed** (`vite build`, `2,329` modules, 0 errors)
- `npm run test:e2e`: **Verified** (`4/4` Playwright tests)
- **Live Cloud Deployment**: **NOT TESTED** (pending user authorization & cloud credentials in Phase 10).

---

## 6. Recommended Deployment Sequence (Phase 10)
1. Provision/verify **MongoDB Atlas** cluster, database user, and Network Access allowlist.
2. Deploy **Backend** to **Render** (`rootDir: backend`) with all required secrets from `TRACEFLOW_PRODUCTION_ENV_TEMPLATE.md`; verify `GET /api/v1/health` returns `database: "connected"`.
3. Deploy **Frontend** to **Vercel** (`rootDir: frontend`) with `VITE_API_URL` and `VITE_SOCKET_URL` pointing to the Render URL.
4. Update Render `CLIENT_URL` to the exact Vercel production URL and verify login, refresh cookie rotation, Socket.IO, and `/store/:slug` in production.
