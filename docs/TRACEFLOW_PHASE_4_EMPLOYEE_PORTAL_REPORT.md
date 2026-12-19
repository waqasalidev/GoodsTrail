# TraceFlow — Phase 4: Employee Inventory Portal Report

## 1. Architecture Audit Findings
- **Backend Data Projection Gap**: `GET /api/v1/products`, `GET /api/v1/products/:id`, `GET /api/v1/inventory`, and `GET /api/v1/inventory/summary` previously returned `unitCost` and `totalValue` to `EMPLOYEE` users. Fixed via server-side field projections omitting `unitCost` and `totalValue` when `req.user.role === 'EMPLOYEE'`.
- **Frontend Role Routing Gap**: `EMPLOYEE` users previously saw Owner/Admin sidebar links (`Reports`, `Employees`, `Settings`) and landed on `/dashboard` after login. Fixed via dedicated `EmployeeLayout` and `ProtectedRoute allowedRoles` enforcement.

## 2. Files Created & Modified
- **Backend Created**: `backend/src/modules/employee/employee.routes.js`, `backend/tests/employee.portal.test.js`
- **Backend Modified**: `backend/src/routes/index.js`, `backend/src/modules/products/product.routes.js` (also added regex metacharacter escaping on `search`/`brand`), `backend/src/modules/inventory/inventory.routes.js`
- **Frontend Created**: `frontend/src/layouts/EmployeeLayout.jsx`, `frontend/src/pages/employee/EmployeeDashboardPage.jsx`, `frontend/src/pages/employee/EmployeeProductsPage.jsx`, `frontend/src/pages/employee/EmployeeStockPage.jsx`, `frontend/src/pages/employee/EmployeeWarehousesPage.jsx`, `frontend/src/pages/employee/EmployeeTransactionsPage.jsx`, `frontend/src/pages/employee/EmployeeProfilePage.jsx`
- **Frontend Modified**: `frontend/src/routes/ProtectedRoute.jsx`, `frontend/src/routes/AppRouter.jsx`, `frontend/src/pages/auth/LoginPage.jsx`, `e2e/traceflow.spec.js`

## 3. Employee Permission Matrix & APIs
- **Reused**: `POST /api/v1/inventory/receive` (`inventory:receive`), `POST /api/v1/inventory/dispatch` (`inventory:dispatch`), `GET /api/v1/inventory/movements` (`inventory:read`), `GET/PATCH /api/v1/settings/preferences` (`authenticate`).
- **Added**: `GET /api/v1/employee/dashboard` (`inventory:read`), `GET /api/v1/employee/products` (`products:read`), `GET /api/v1/employee/warehouses` (`warehouses:read`) — all scoped by `req.organizationId` and `user.assignedWarehouses` (when set), with `unitCost` and `totalValue` strictly omitted.

## 4. Test Results
- `npm run test:backend`: **19/19 test files passed, 95/95 tests passed**.
- `npm run build`: **Passed** (`vite build`, 0 errors).
- `npm run test:e2e`: **Verified** (see live run output).
