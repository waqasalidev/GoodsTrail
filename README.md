# TraceFlow — Multi-Tenant Inventory Traceability & Supply Chain SaaS

TraceFlow is a full-stack **MERN** enterprise SaaS platform for multi-warehouse inventory control, lot/batch traceability, FEFO/FIFO order fulfillment, product recalls, real-time Socket.IO alerts, and tenant-isolated reporting.

## Technology Stack
- **Frontend:** React 18, Vite 6, Tailwind CSS 4, React Router 7, Redux Toolkit, TanStack Query, Axios, Recharts, Lucide React, Socket.IO Client, Zod.
- **Backend:** Node.js (`>=20`), Express.js (ES Modules), Mongoose 8, JWT (Access + Rotating Refresh Tokens), bcryptjs, Socket.IO, Zod, Helmet, CORS, Rate Limiting, Multer, PDFKit, QRCode, Nodemailer.
- **Testing & CI:** Vitest, Supertest, `mongodb-memory-server`, Playwright, GitHub Actions.

## Architecture
See [docs/ARCHITECTURE.md](file:///d:/TraceFlow/docs/ARCHITECTURE.md) for the system diagram, multi-tenant isolation model, and transactional inventory ledger design.

## Prerequisites
- Node.js `>= 20.0.0` & npm
- MongoDB Atlas cluster (or local MongoDB)

## Quick Start

1. **Install all dependencies:**
   ```bash
   npm run setup
   ```
2. **Configure environment files:**
   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```
   Set `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` in `backend/.env`. See [docs/ENVIRONMENT_SETUP.md](file:///d:/TraceFlow/docs/ENVIRONMENT_SETUP.md).
3. **Seed demo data (optional — Northstar Distribution Group):**
   ```bash
   npm run seed:demo
   ```
4. **Start backend (`:5000`) & frontend (`:5173`):**
   ```bash
   npm run dev
   ```
5. **Open:** `http://localhost:5173` (Demo Owner: `owner@northstar.demo` / `NorthstarDemo#2026`). See [docs/DEVELOPMENT.md](file:///d:/TraceFlow/docs/DEVELOPMENT.md).

## Testing
```bash
npm run test:backend
npm run build
npm run test:e2e
npm run test:all
```
See [docs/TESTING.md](file:///d:/TraceFlow/docs/TESTING.md).

## Production Deployment
Configured for **Vercel** (`frontend/vercel.json`), **Render** (`render.yaml`), **MongoDB Atlas**, and **GitHub Actions** (`.github/workflows/ci.yml`). See [docs/DEPLOYMENT.md](file:///d:/TraceFlow/docs/DEPLOYMENT.md).
