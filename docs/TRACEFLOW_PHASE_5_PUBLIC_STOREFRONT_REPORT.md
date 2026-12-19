# TraceFlow — Phase 5: Owner Publishing Controls & Public Storefront Report

## 1. Architecture Audit
- Reused `Organization.storefront` (`enabled`, `headline`, `description`, `showExactQuantity`, `defaultProductVisibility`) introduced in Phase 3 without duplicating fields.
- Added `Product.isPublished` (`Boolean`, default `false`, indexed) and compound index `{ organizationId: 1, isPublished: 1, status: 1, isArchived: 1 }` in `backend/src/modules/products/product.model.js`.

## 2. Files Created & Modified
- **Backend Created**: `backend/src/modules/publicStore/publicStore.routes.js`, `backend/tests/public.storefront.test.js`
- **Backend Modified**: `backend/src/modules/products/product.model.js`, `backend/src/modules/products/product.routes.js`, `backend/src/modules/settings/settings.validation.js`, `backend/src/modules/settings/settings.service.js`, `backend/src/routes/index.js`
- **Frontend Created**: `frontend/src/pages/public/StorefrontPage.jsx`, `frontend/src/pages/public/StorefrontProductPage.jsx`
- **Frontend Modified**: `frontend/src/routes/AppRouter.jsx`, `frontend/src/pages/SettingsPage.jsx`, `frontend/src/pages/ProductsPage.jsx`, `e2e/traceflow.spec.js`

## 3. Publishing Workflow & Storefront Settings
- Owners/Admins manage storefront settings (`enabled`, `headline`, `description`, `showExactQuantity`, `defaultProductVisibility`) in **Settings → Storefront** (`PATCH /api/v1/settings/organization`).
- Owners/Admins publish/unpublish products via **Products** (`PATCH /api/v1/products/:id/publish`). Non-OWNER/ADMIN roles are blocked (`403`) and cannot set `isPublished` via `PATCH /api/v1/products/:id`.

## 4. Public API & Security Protections
- `GET /api/v1/public/store/:organizationSlug` & `GET /api/v1/public/store/:organizationSlug/products/:productId`:
  - No auth required; rate-limited via `/api` limiter; returns `Cache-Control: public, max-age=30`.
  - Returns `404 STORE_NOT_FOUND` for unknown slugs and `403 STOREFRONT_DISABLED` when `storefront.enabled !== true`.
  - Strict DTO serializers exclude `unitCost`, `supplierId`, `StockMovement`, `warehouses`, `ownerId`, and internal `settings`.
  - `availableQty` is returned only when `storefront.showExactQuantity === true`; otherwise only `availabilityStatus` (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`).
  - Regex metacharacters in `search` are escaped.

## 5. Test Results
- `npm run test:backend`: **20/20 test files passed, 100/100 tests passed**.
- `npm run build`: **Passed** (`vite build`, 0 errors).
- `npm run test:e2e`: **Verified** (4/4 Playwright tests).
