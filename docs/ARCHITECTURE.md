# TraceFlow Architecture

TraceFlow is a **Modular Monolith** MERN SaaS application with clear separation between the React/Vite SPA (`frontend/`) and the Express/Socket.IO API (`backend/`).

```mermaid
flowchart TB
  Client["React 18 + Vite 6 + Tailwind + Redux + TanStack Query"] -->|HTTPS REST /api/v1| API["Express.js Modular Monolith"]
  Client <-->|WebSocket + JWT| Socket["Socket.IO Server"]
  API --> Auth["JWT + Active Membership + RBAC Middleware"]
  Auth --> Modules["25 Domain Modules (Controller -> Service -> Model)"]
  Modules --> Mongo[("MongoDB Atlas + Mongoose (Compound Tenant Indexes)")]
  Modules --> Storage["Storage Abstraction (Cloudinary / Local Disk)"]
  Modules --> Email["Email Service (Resend / SMTP / Fallback)"]
```

## Multi-Tenant Isolation & RBAC
- Every tenant-owned collection carries `organizationId` with compound indexes (`{ organizationId: 1, ... }`).
- `authenticate` verifies the JWT access token, loads the user's active `Membership`, and attaches `req.organizationId` and resolved permissions. Client-supplied `organizationId` values are never trusted for authorization.
- 7 roles (`SUPER_ADMIN`, `OWNER`, `ADMIN`, `MANAGER`, `WAREHOUSE_MANAGER`, `EMPLOYEE`, `VIEWER`) map to granular permissions (`org:*`, `products:*`, `inventory:*`, `po:*`, `so:*`, `recalls:*`, `analytics:read`, etc.).

## Inventory Engine & Traceability
- Stock mutations (`receiveStock`, `adjustStock`, `reserveStock`, `releaseReservation`, `dispatchStock`, `quarantineBatchStock`) run inside `runWithTransaction` (MongoDB replica-set transactions with standalone fallback).
- Every stock change appends an immutable `StockMovement` record and checks idempotency keys.
- `SalesOrder` fulfillment allocates eligible active, non-expired, non-quarantined batches using FEFO (`expiryDate` ascending).
- MongoDB aggregation pipelines in `dashboard` and `reports` explicitly cast `organizationId` to `mongoose.Types.ObjectId` before `$match`.
