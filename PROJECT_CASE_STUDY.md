# TraceFlow — Engineering Case Study

## 1. Business Problem
Supply-chain and distribution teams frequently rely on disconnected spreadsheets or legacy ERPs that lack lot-level traceability, fail under concurrent order reservations, and expose tenants to cross-organization data leaks. When a supplier issues a safety recall, teams often cannot identify which warehouse still holds affected units or which customers received shipments from that lot.

## 2. System Architecture
TraceFlow is structured as a **modular monolith** (`frontend/` + `backend/`):
- **Backend (`backend/src/modules/*`)**: Each domain module separates Mongoose models, Zod validators, business services, controllers, and Express routes.
- **Tenant Context**: `authenticate` verifies the JWT access token, loads the user's active `Membership`, and attaches `req.organizationId` and resolved permissions. Client-supplied `organizationId` values are never trusted.

## 3. Major Engineering Decisions & Challenges
- **Inventory Consistency**: Stock mutations (`receiveStock`, `adjustStock`, `reserveStock`, `releaseReservation`, `dispatchStock`) run inside `runWithTransaction`, enforce idempotency keys, and append immutable `StockMovement` records.
- **FEFO Batch Allocation**: `SalesOrder` fulfillment selects active, non-expired, non-quarantined batches sorted by earliest `expiryDate` and records exact batch quantities shipped.
- **Safe File & Email Abstractions**: Storage (`Cloudinary` or `local` with random hex filenames and strict MIME/extension whitelisting) and Email (`Resend`, `SMTP`, or `development_fallback`) degrade gracefully when external credentials are absent without faking success.
- **Bounded Streaming Exports**: Reports aggregate directly in MongoDB (casting `organizationId` to `ObjectId` for `$match`) and stream CSV/PDF (`pdfkit`) directly to HTTP responses up to 5,000 rows without temporary disk files.

## 4. Verification & Deployment
- **16 Vitest + Supertest suites** running against `mongodb-memory-server` verify multi-tenant isolation, RBAC, concurrency, FEFO, recalls, Socket.IO, exports, file security, and NoSQL injection resistance.
- Configured for **Vercel** (`frontend/vercel.json`), **Render** (`render.yaml`), **MongoDB Atlas**, and **GitHub Actions** (`.github/workflows/ci.yml`).
