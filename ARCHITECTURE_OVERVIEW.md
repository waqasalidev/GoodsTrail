# TraceFlow — Architecture Overview

## Layered Modular Monolith
- **Presentation (`frontend/src/`)**: React 18 SPA with Redux Toolkit (auth & UI state), TanStack Query (server state & cache invalidation), Axios interceptors (automatic access-token refresh), Recharts, and Socket.IO client.
- **API & Security (`backend/src/middleware/`)**: Helmet, explicit CORS allowlist, rate limiter, 1 MB body limit, `$`/`.` NoSQL key sanitizer, request ID + structured logger, JWT `authenticate`, `requirePermission`, and centralized `errorHandler`.
- **Domain Modules (`backend/src/modules/`)**:
  - `auth`, `organizations`, `users`, `roles`, `settings`, `files`
  - `products`, `categories`, `warehouses`, `locations`, `suppliers`, `customers`
  - `inventory`, `batches`, `stockMovements`, `purchaseOrders`, `salesOrders`, `transfers`
  - `codes`, `recalls`, `notifications`, `dashboard`, `reports`, `analytics`, `auditLogs`
- **Data Layer (`MongoDB + Mongoose`)**: Compound tenant indexes (`{ organizationId: 1, ... }`), unique constraints per organization, and `runWithTransaction` wrapper for multi-document atomicity.
