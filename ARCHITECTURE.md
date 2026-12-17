# TraceFlow — System Architecture

## 1. Overview
TraceFlow is a multi-tenant Inventory Traceability & Supply Chain Management SaaS built as a **modular monolith** with two main applications:
- `frontend/` — React.js + Vite + Tailwind CSS + Redux Toolkit + React Router + Recharts + Socket.io Client
- `backend/` — Node.js + Express.js (ESM) + Mongoose + JWT + Zod + Socket.io

## 2. Frontend Structure (`frontend/`)
```
frontend/
  src/
    app/          # Root App shell
    assets/       # Global styles & static assets
    components/   # Reusable UI primitives (Badge, DataTable, Modal, QrModal, StatCard, ToastContainer)
    features/     # Domain feature modules (auth, dashboard, organizations, employees, products, categories,
                  # suppliers, customers, warehouses, inventory, batches, purchase-orders, sales-orders,
                  # transfers, traceability, recalls, notifications, reports, settings)
    hooks/        # Custom React hooks (useAuth, useDebounce)
    layouts/      # Application shell layouts (AppLayout)
    lib/          # Configured Axios & Socket.IO clients
    pages/        # Route-level page components
    routes/       # AppRouter & ProtectedRoute
    services/     # API & Socket.IO client services
    store/        # Redux Toolkit store & slices
    utils/        # Formatters & error extractors
```

## 3. Backend Structure (`backend/`)
```
backend/
  src/
    config/       # env, db
    constants/    # roles, permissions, statuses
    controllers/  # Thin HTTP handlers (health.controller.js + module controllers)
    jobs/         # Scheduled expiry & alert background jobs
    middleware/   # auth, tenant, validate, errorHandler, rateLimiter, sanitize
    models/       # Mongoose schemas & unified exports (User, Organization, Membership, Invitation,
                  # Category, Product, Supplier, Customer, Warehouse, Inventory, StockMovement, Batch,
                  # PurchaseOrder, SalesOrder, Transfer, Recall, Notification, AuditLog)
    modules/      # Modular domain packages (model, validation, service, controller, routes)
    routes/       # Centralized /api/v1 router
    services/     # Business logic layer
    sockets/      # Socket.IO server & tenant-scoped rooms
    utils/        # AppError, apiResponse, asyncHandler, pagination, transaction, email, qr
    validators/   # Zod request validation schemas
    app.js
    server.js
```

## 4. Multi-Tenancy & API Architecture
- **API Base Path**: `/api/v1` with `/api/v1/health` and `/health` health checks.
- **Tenant Isolation**: Every tenant-owned collection carries `organizationId`, derived exclusively from verified server-side JWT/membership context (`req.organizationId` enforced by `auth` and `tenant` middleware).
- **Inventory & Traceability**: Immutable `StockMovement` ledger, atomic conditional updates, idempotency keys, FEFO/FIFO allocation, and recall quarantine enforcement.
