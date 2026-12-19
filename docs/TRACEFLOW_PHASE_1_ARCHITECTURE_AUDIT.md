# TraceFlow — Phase 1 Complete Architecture & Security Audit

**Audit Mode**: Read-only codebase inspection + non-destructive in-memory tests (`mongodb-memory-server`) and frontend production build. No source files or MongoDB Atlas records were modified.

---

## 1. Executive Summary
TraceFlow is a working **Modular Monolith MERN SaaS** with strong backend multi-tenant isolation, RBAC, transactional inventory ledger, FEFO batch tracking, recalls, Socket.IO notifications, CSV/PDF exports, and file/email abstractions. To transform it into a **3-experience Multi-Tenant SaaS** (**Owner/Admin Dashboard**, **Employee Inventory Portal**, and **Public Customer Storefront**), the core backend engine can be reused directly, while targeted additions are needed for: (1) multi-step Owner Onboarding, (2) role-separated Employee Inventory Portal, (3) `Organization.storefront` + `Product.isPublished` + `/api/v1/public/store/:slug` + `/store/:organizationSlug`, and (4) regex escaping on product search queries.

---

## 2. Current Project Architecture
- **Root (`package.json`, `scripts/dev.js`)**: Unified scripts (`setup`, `dev`, `build`, `test:backend`, `test:e2e`, `test:all`, `seed:demo`, `seed:demo:reset`).
- **Backend (`backend/src/`)**: Express 4 ES Modules (`app.js`, `server.js`), Mongoose 8 (`config/db.js`), Socket.IO (`sockets/index.js`), 25 domain modules under `backend/src/modules/*`.
- **Frontend (`frontend/src/`)**: React 18, Vite 6, Tailwind CSS 4, Redux Toolkit (`store/authSlice.js`, `uiSlice.js`), TanStack Query, Axios (`services/api.js` with `/auth/refresh` interceptor), Socket.IO client (`services/socket.js`), React Router 7 (`routes/AppRouter.jsx`).
- **E2E (`e2e/`, `playwright.config.js`, `backend/src/scripts/e2eServer.js`)**: Isolated in-memory E2E server on port `5055` + Vite on `5175`.

---

## 3. Existing Features and Their Status
- **Implemented & Verified**: Auth & rotating refresh tokens, 7-role RBAC, Organizations & Invitations, Products & Categories, Warehouses & Suppliers & Customers, Inventory Engine & immutable `StockMovement` ledger, Purchase & Sales Orders, Batches & FEFO & Expiry, QR Codes & Barcode Lookup, Recalls & Quarantine, Real-time Socket.IO Notifications, 9 Reports + CSV/PDF exports, File Uploads (`local` + `cloudinary`), Email (`resend` + `smtp` + fallback), Settings & Preferences, Northstar demo seed (`seedDemo.js`).
- **Not Implemented (Target SaaS Gaps)**:
  - Role-separated Employee Inventory Portal UI
  - Public Customer Storefront (`/store/:organizationSlug` & `/api/v1/public/store/:slug`)
  - 6-step Owner Onboarding Wizard (currently 1-step warehouse + strategy only)
  - Product `isPublished` & Organization `storefront` settings

---

## 4. Authentication Audit
- **File**: `backend/src/modules/auth/auth.service.js` (`registerOrganizationAndOwner`, `issueTokenPair`, `seedOrganizationRoles`) & `backend/src/modules/auth/auth.validation.js` (`registerSchema`).
- **Current Behavior**: Public registration creates a new `Organization` with a unique `slug`, seeds org roles, creates the first `User` with `ROLES.OWNER`, creates an active `Membership`, and issues JWT access + HttpOnly refresh cookies. `registerSchema` does not accept `role` or `organizationId`, preventing self-escalation.
- **Gap**: `registerSchema` accepts free-text `industry` rather than an explicit `businessType` option; `OnboardingPage.jsx` only configures warehouse + allocation strategy.
- **Recommendation**: Add `businessType` support (backward compatible with `industry`) and expand `OnboardingPage.jsx` to 6 steps (**Medium**).

---

## 5. Multi-Tenant Security Audit
- **File**: `backend/src/middleware/auth.js` (`attachUserFromToken`, `authenticate`).
- **Current Behavior**: Extracts `x-organization-id` or JWT `org` claim, verifies `Organization` is active, and verifies an `ACTIVE` `Membership` record for `(userId, targetOrgId)` before attaching `req.organizationId`.
- **Socket.IO (`backend/src/sockets/index.js`)**: Verifies JWT + active `Membership` on handshake; rejects cross-tenant `subscribe:organization` room joins.
- **Public Storefront Risk (Future)**: Any future `/api/v1/public/store/:slug` endpoint will bypass `authenticate`, so it **must** enforce `storefront.enabled === true`, `isPublished === true`, `status === 'ACTIVE'`, `isArchived === false`, and explicitly project out `unitCost`, `supplierId`, `StockMovement`, and internal org fields (**Critical**).

---

## 6. RBAC Permission Matrix
Source: `backend/src/utils/permissions.js` (`DEFAULT_ROLE_PERMISSIONS`):

| Role | Read Scope | Write / Operational Scope | Admin / Settings Scope |
|---|---|---|---|
| `OWNER` | All | All | `org:update`, `users:manage`, `roles:manage`, `audit:read` |
| `ADMIN` | All | All except `roles:manage` | `org:update`, `users:manage`, `audit:read` |
| `MANAGER` | All | Products, Warehouses, Suppliers, Customers, Inventory (adjust/receive/dispatch), PO/SO/Transfers (approve), Recalls | `analytics:read`, `audit:read` (no `org:update` / `users:manage`) |
| `WAREHOUSE_MANAGER` | Org, Products, Warehouses, Suppliers, Customers, Inventory, Batches, PO/SO/Transfers, Recalls, Analytics | Warehouses, Inventory (adjust/receive/dispatch), Batches, SO dispatch, Transfers (write/approve) | None |
| `EMPLOYEE` | Org, Products, Warehouses, Suppliers, Customers, Inventory, Batches, PO/SO/Transfers, Recalls | `inventory:receive`, `inventory:dispatch`, `po:write`, `so:write`, `transfers:write` | **None** (no `inventory:adjust`, `analytics:read`, `users:read`, `org:update`) |
| `VIEWER` | All operational + `analytics:read` | **None** | **None** |

- **Gap**: `frontend/src/routes/ProtectedRoute.jsx` only checks `isAuthenticated` (no `allowedRoles` check), and `frontend/src/layouts/components/Sidebar.jsx` shows `Reports`, `Employees`, and `Settings` links to `EMPLOYEE` users even though backend returns `403` (**High**).

---

## 7. Product and Inventory Audit
- **Files**: `backend/src/modules/products/product.model.js`, `product.routes.js`, `backend/src/modules/inventory/inventory.model.js`, `inventory.service.js`.
- **Reusable As-Is**: `receiveStock`, `adjustStock`, `reserveStock`, `releaseReservation`, `dispatchStock`, `quarantineBatchStock`, `runWithTransaction`, immutable `StockMovement` ledger, FEFO batch selection, compound indexes.
- **Gaps**:
  1. `product.model.js` lacks `isPublished` (`Boolean`, default `false`) for public storefront visibility (**High**).
  2. `product.routes.js` line 29 validates `imageUrl` with `z.string().url()`, rejecting relative `/api/v1/files/:id/download` URLs (**Medium**).
  3. `product.routes.js` lines 62 & 65–70 pass `req.query.search` and `req.query.brand` directly into `$regex` without escaping regex metacharacters (**Medium**).

---

## 8. Frontend Architecture Audit
- **Files**: `frontend/src/routes/AppRouter.jsx`, `frontend/src/routes/ProtectedRoute.jsx`, `frontend/src/layouts/components/Sidebar.jsx`.
- **Current State**: Clean Redux + TanStack Query + Tailwind design system with reusable UI components.
- **Plan for 3 Experiences**:
  - **A. Owner/Admin**: Existing full layout + product publishing toggle + storefront settings tab.
  - **B. Employee Portal**: Add role-filtered `Sidebar.jsx` navigation + `ProtectedRoute` role guard + `/employee` simplified operational portal (search by name/SKU/barcode, stock availability, authorized receive/issue, movement history).
  - **C. Public Storefront**: Unauthenticated `/store/:organizationSlug` route outside `ProtectedRoute`.

---

## 9. Public Storefront Feasibility
- **Feasible with minimal, backward-compatible additions**:
  - `Organization`: add `storefront` subdocument (`enabled`, `headline`, `description`, `showExactQuantity`, `contactEmail`, `contactPhone`).
  - `Product`: add `isPublished` (default `false`) + compound index `{ organizationId: 1, isPublished: 1, status: 1, isArchived: 1 }`.
  - Public API (`/api/v1/public/store/:slug`): joins `Inventory` totals per product and returns `inStock` / `lowStock` / `outOfStock` (plus `availableQty` *only* if `storefront.showExactQuantity === true`). Never returns `unitCost`.

---

## 10. Database Schema Audit
- `Organization.slug`: `unique: true` (already indexed).
- `Product`: `{ organizationId: 1, sku: 1 }` unique, partial unique barcode, `{ organizationId: 1, isArchived: 1, createdAt: -1 }`, text index.
- `Inventory`: `{ organizationId: 1, productId: 1, warehouseId: 1 }` unique, `{ organizationId: 1, warehouseId: 1, availableQty: 1 }`.
- `Warehouse`: `{ organizationId: 1, code: 1 }` unique.
- **No missing `organizationId` fields** on tenant-owned collections.

---

## 11. API Endpoint Inventory
Mounted under `/api/v1` in `backend/src/routes/index.js`:
- **Active**: `/health`, `/auth`, `/organizations`, `/users`, `/roles`, `/settings`, `/files`, `/products`, `/categories`, `/suppliers`, `/customers`, `/warehouses`, `/locations`, `/inventory`, `/batches`, `/codes`, `/stock-movements`, `/purchase-orders`, `/sales-orders`, `/transfers`, `/recalls`, `/notifications`, `/dashboard`, `/reports`, `/analytics`, `/audit-logs`.
- **Stub (`501`)**: `/traceability` (frontend uses `/batches/:id/traceability`).
- **To Add**: `/public/store/:slug` (public storefront).

---

## 12. Security Vulnerabilities and Risks
1. **Unescaped `$regex` in `product.routes.js`** (`req.query.search`, `req.query.brand`) — **Medium**: Escape regex special characters before `$regex`.
2. **Future Public Storefront Cost/Data Leak Risk** — **Critical**: Must use strict allowlist projection (`name`, `sku`, `brand`, `category`, `description`, `unitOfMeasure`, `sellingPrice`, `imageUrl`) and never expose `unitCost`.
3. **Frontend Role Navigation Mismatch** — **High**: `Sidebar.jsx` and `ProtectedRoute.jsx` should hide/block owner/admin routes for `EMPLOYEE` users.

---

## 13. Technical Debt
- `frontend/src/features/*` contains thin Axios wrappers (`lib/axios.js`) alongside `services/api.js` (non-blocking, preserve for compatibility).
- `/api/v1/traceability` stub remains in `routes/index.js` (used by `infrastructure.test.js` `501` test).

---

## 14–15. Required Changes & Files Likely to Be Modified
- `backend/src/modules/organizations/organization.model.js` (add `storefront`)
- `backend/src/modules/products/product.model.js`, `product.routes.js` (add `isPublished`, regex escape, relative `imageUrl` support)
- `backend/src/modules/settings/settings.validation.js`, `settings.service.js` (storefront settings)
- `backend/src/modules/publicStore/*` + `backend/src/routes/index.js` (public storefront API)
- `backend/src/scripts/migrateSaaS.js` (idempotent backfill migration)
- `frontend/src/routes/AppRouter.jsx`, `ProtectedRoute.jsx`, `Sidebar.jsx`
- `frontend/src/pages/auth/RegisterPage.jsx`, `OnboardingPage.jsx`, `ProductsPage.jsx`, `SettingsPage.jsx`
- `frontend/src/pages/employee/EmployeePortalPage.jsx`, `frontend/src/pages/public/StorefrontPage.jsx`

---

## 16. Database Migration Risks
- **Low Risk**: Both `Organization.storefront` and `Product.isPublished` are additive optional fields with safe defaults (`enabled: false`, `isPublished: false`). Existing `northstar-distribution-group` demo data and any real customer data remain intact.

---

## 17. Existing Test Results (Verified Non-Destructively)
- `npm run test:backend` (Vitest + `mongodb-memory-server`): **16/16 test files passed, 81/81 tests passed**.
- `npm run build` (`vite build`): **Passed** (`2,235` modules transformed in `32.38s`, 0 errors, all chunks `< 410 kB`).
- *Note*: MongoDB Atlas in `backend/.env` is not modified during tests.

---

## 18–20. Recommended Implementation Sequence, Dependencies & Readiness Assessment
1. **Dependencies**: Phase 3/4 (Schema & Onboarding) -> Phase 5 (Owner Storefront/Publishing Controls) -> Phase 6 (Employee Portal) & Phase 7 (Public Storefront) -> Phase 8 (Security & Tenant Tests) -> Phase 9 (Migration Script) -> Phase 10 (Full Regression & Docs).
2. **Readiness Assessment**: **HIGH**. Existing multi-tenant auth, RBAC, and transactional inventory engine are solid; all SaaS enhancements layer cleanly onto the existing modular monolith.
