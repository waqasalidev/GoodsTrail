# TraceFlow — System Architecture

## 1. Overview
TraceFlow is a multi-tenant Inventory Traceability & Supply Chain Management SaaS built as a **modular monolith** using the MERN stack (MongoDB, Express.js, React.js, Node.js) in JavaScript (ES Modules).

## 2. High-Level Architecture
- **Frontend (`client/`)**: React 19 + Vite + Tailwind CSS + Redux Toolkit + React Router + React Hook Form + Zod + Recharts + Lucide React + Socket.io Client.
- **Backend (`server/`)**: Node.js + Express.js (ESM) + Mongoose + JWT (Access + Refresh with rotation/revocation) + bcrypt + Zod + Helmet + CORS + Express Rate Limit + Socket.io.
- **Database**: MongoDB (Atlas in production, `mongodb-memory-server` for automated integration tests).

## 3. Multi-Tenancy Model
- Every tenant-owned collection includes `organizationId` (indexed, and part of compound unique indexes such as `{ organizationId: 1, sku: 1 }`).
- Tenant context (`req.organizationId`) is derived exclusively from the authenticated user's server-side JWT / membership record—never trusted from arbitrary client request bodies or query params.
- All service-layer queries filter by `organizationId`.

## 4. Backend Modular Monolith Structure
```
server/
  src/
    config/         # env, db, cors, logger
    middleware/     # auth, rbac, tenant, validate, errorHandler, rateLimiter
    modules/
      auth/
      organizations/
      users/
      roles/
      warehouses/
      locations/
      products/
      suppliers/
      customers/
      inventory/
      batches/
      stockMovements/
      purchaseOrders/
      salesOrders/
      transfers/
      recalls/
      notifications/
      analytics/
      auditLogs/
    sockets/        # Socket.io server & tenant-scoped rooms
    jobs/           # Scheduled expiry & low-stock checks
    utils/          # AppError, asyncHandler, apiResponse, pagination, qr, idempotency
    app.js
    server.js
```
Each module separates:
- `*.model.js` (Mongoose schema & indexes)
- `*.validation.js` (Zod schemas)
- `*.service.js` (Business logic, transactions, tenant-scoped DB operations)
- `*.controller.js` (Thin HTTP request/response handlers)
- `*.routes.js` (Express router with auth & permission middleware)

## 5. Inventory & Traceability Invariants
- **Immutable Ledger**: `StockMovement` documents are append-only; no update or delete endpoints exist.
- **Atomic & Transactional Updates**: Stock receiving, reservation, dispatch, transfer, adjustment, and recall quarantine use atomic conditional updates (`availableQty >= qty`) and MongoDB transactions (when replica set is available, with safe fallback for standalone).
- **Idempotency**: Sensitive operations (PO receiving, SO dispatch, transfers) support idempotency keys to prevent duplicate stock mutations on retries.
- **Recall Enforcement**: Recalled or quarantined batches (`status: 'RECALLED' | 'QUARANTINED' | 'EXPIRED'`) are excluded from normal stock allocation and dispatch.
- **QR Security**: QR codes encode signed/opaque internal identifiers or authenticated app routes (`/batches/:id`, `/products/:id`, `/inventory/:id`) that require authentication and tenant verification.
