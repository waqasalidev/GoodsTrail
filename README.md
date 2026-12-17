# TraceFlow — Multi-Tenant Inventory Traceability & Supply Chain SaaS

TraceFlow is a full-stack **MERN** enterprise SaaS platform built for end-to-end inventory control, batch/lot traceability, FEFO/FIFO order fulfillment, product recalls, real-time notifications, and tenant-isolated operational reporting.

## Business Problem & Solution
Mid-market distributors and medical/industrial supply chains struggle to reconcile stock across multiple warehouses, prevent negative inventory under concurrent orders, trace defective lots from supplier to customer, and quarantine recalled batches without halting unrelated operations. TraceFlow solves this with:
- **Multi-Tenant Organization Isolation**: Every tenant-owned document carries `organizationId` enforced by server-side JWT + active `Membership` validation.
- **Immutable Stock Movement Ledger**: Every receipt, adjustment, reservation, transfer, shipment, and recall quarantine appends an immutable `StockMovement` record using atomic/transactional updates.
- **Batch Traceability & Recalls**: Full chain-of-custody (`Supplier -> PO Receiving -> Warehouse -> Transfers -> Sales Dispatch`) with FEFO allocation, QR/barcode lookup, and one-click recall quarantine.

## Architecture Overview

```mermaid
flowchart LR
  Client["React + Vite + Tailwind + Redux + TanStack Query"] -->|HTTPS REST /api/v1| API["Express.js Modular Monolith"]
  Client <-->|WebSocket + JWT Auth| Socket["Socket.IO Server"]
  API --> Auth["JWT + RBAC + Tenant Context Middleware"]
  Auth --> Services["Domain Services (Inventory, Orders, Batches, Recalls, Reports, Files)"]
  Services --> Mongo[("MongoDB Atlas + Mongoose")]
  Services --> Storage["Storage Abstraction (Cloudinary / Local Disk)"]
  Services --> Email["Email Abstraction (Resend / SMTP / Fallback)"]
```

## Technology Stack
- **Frontend**: React 18, Vite 6, Tailwind CSS 4, React Router 7, Redux Toolkit, TanStack Query, Axios, Recharts, Lucide React, Socket.IO Client, Zod.
- **Backend**: Node.js (>=20), Express.js (ES Modules), Mongoose 8, JWT (Access + Rotating Refresh Tokens), bcryptjs, Socket.IO, Zod, Helmet, CORS, Express Rate Limit, Multer, PDFKit, QRCode, Nodemailer.
- **Testing & CI**: Vitest, Supertest, `mongodb-memory-server`, GitHub Actions (`.github/workflows/ci.yml`).

## Core Features
- **Multi-Tenant Auth & RBAC**: 7 roles (`SUPER_ADMIN`, `OWNER`, `ADMIN`, `MANAGER`, `WAREHOUSE_MANAGER`, `EMPLOYEE`, `VIEWER`), granular permissions, rotating refresh tokens, invitations.
- **Catalog & Network**: Products (org-unique SKU & barcode), hierarchical Categories, Warehouses, Suppliers, Customers.
- **Inventory Engine & Ledger**: Atomic stock adjustments, reservations, releases, warehouse transfers, idempotency keys, negative-stock prevention.
- **Orders & Batches**: PO lifecycle (`DRAFT -> SUBMITTED -> APPROVED -> RECEIVED`), SO lifecycle (`DRAFT -> CONFIRMED -> FULFILLED`), FEFO batch allocation, expiry alerts.
- **QR/Barcodes & Recalls**: Authenticated QR generation & lookup, Recall activation with automatic stock quarantine and dispatch blocking.
- **Real-Time Notifications & Reports**: Socket.IO tenant/user rooms, 9 MongoDB aggregation reports, CSV & PDF (`pdfkit`) streaming exports, file attachments, organization settings & user preferences.

## Local Installation & Running
1. Clone the repo and install dependencies:
   ```bash
   npm --prefix backend install
   npm --prefix frontend install
   ```
2. Copy `.env.example` to `.env` in both `backend/` and `frontend/` and configure `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET`.
3. Seed the **Northstar Distribution Group** demo dataset (optional):
   ```bash
   npm --prefix backend run seed:demo
   ```
4. Start backend and frontend in separate terminals:
   ```bash
   npm run dev:backend
   npm run dev:frontend
   ```

## Demo Accounts (Northstar Distribution Group)
Run `npm --prefix backend run seed:demo` (or `seed:demo:reset` to reset safely):
- **Owner**: `owner@northstar.demo`
- **Admin**: `admin@northstar.demo`
- **Manager**: `manager@northstar.demo`
- **Employee**: `employee@northstar.demo`
- **Viewer**: `viewer@northstar.demo`
- **Demo Password**: `NorthstarDemo#2026` *(development/demo use only — never use in production)*

## Testing
```bash
npm run test:backend
npm run build:frontend
```

## Deployment
See [DEPLOYMENT_GUIDE.md](file:///d:/TraceFlow/DEPLOYMENT_GUIDE.md) for Vercel (frontend), Render (backend), MongoDB Atlas, and GitHub Actions CI details, and [INTEGRATIONS.md](file:///d:/TraceFlow/INTEGRATIONS.md) for Cloudinary & Resend/SMTP configuration.

## Known Limitations & Future Improvements
- Render's free-tier local filesystem is ephemeral; persistent uploads require Cloudinary credentials.
- Playwright browser E2E automation is not bundled in `package.json`; end-to-end API coverage is provided by `backend/tests/workflows.test.js` and `backend/tests/qa.security.audit.test.js`.
- Future: Multi-currency FX conversion, webhook subscriptions, and automated carrier tracking APIs.
