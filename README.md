# TraceFlow — Multi-Tenant Inventory Traceability & Supply Chain SaaS

TraceFlow is an enterprise-grade MERN Stack SaaS platform for multi-tenant inventory management, batch/lot tracking, FEFO/FIFO stock allocation, purchase & sales order workflows, inter-warehouse transfers, end-to-end batch traceability, QR labeling, and recall quarantine management.

## Key Features
- **Multi-Tenant Isolation**: Every tenant-owned record carries `organizationId`, derived exclusively from server-side verified JWT/membership context, with compound indexes (`{ organizationId: 1, sku: 1 }`).
- **RBAC & Secure Auth**: JWT access + rotating refresh tokens with reuse detection, HttpOnly cookies, bcrypt hashing, email verification, password reset, and permission-based RBAC (`OWNER`, `ADMIN`, `MANAGER`, `WAREHOUSE_MANAGER`, `EMPLOYEE`, `VIEWER`).
- **Inventory Engine**: Atomic stock receiving, reservation, FEFO/FIFO dispatch, adjustments, and an immutable append-only `StockMovement` ledger with idempotency keys.
- **Batch Traceability & QR**: Complete lifecycle view (`SUPPLIER -> PO -> WAREHOUSE -> STOCK MOVEMENTS -> CUSTOMER DISPATCH -> RECALL`) and authenticated QR codes for products and batches.
- **Recall Management**: Instant batch quarantine, identification of dispatched quantities and affected customers, and dispatch blocking for recalled/quarantined batches.
- **Real-Time Notifications**: Socket.io tenant-scoped alerts for low stock, expiry, order updates, and recalls.
- **Analytics Dashboard**: Real-time KPIs, 14-day inbound/outbound movement trends, warehouse stock distribution, expiring batch alerts, and CSV export.

## Technology Stack
- **Frontend**: React 18, Vite, Tailwind CSS v4, Redux Toolkit, React Router v7, Axios, React Hook Form, Zod, Recharts, Lucide React, Socket.io Client.
- **Backend**: Node.js (ESM), Express.js, Mongoose, JWT, bcryptjs, Zod, Helmet, CORS, Express Rate Limit, Socket.io, QRCode, Nodemailer.
- **Database**: MongoDB (Atlas in production, `mongodb-memory-server` for automated integration tests).
- **Testing**: Vitest & Supertest.

## Quick Start
See [SETUP_GUIDE.md](./SETUP_GUIDE.md) for local setup and [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for production deployment.

```bash
# Backend
cd backend
cp .env.example .env
npm install
npm run dev

# Frontend
cd frontend
cp .env.example .env
npm install
npm run dev
```
