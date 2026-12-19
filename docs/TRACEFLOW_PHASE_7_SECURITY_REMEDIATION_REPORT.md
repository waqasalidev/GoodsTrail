# TraceFlow — Phase 7 Security Remediation Report

**Audit Baseline Commit**: `082a57e`

---

## 1. Remediations Implemented

### SEC-01 — Dependency Security (Documented Major-Upgrade Boundary)
- **Installed Versions (`npm --prefix backend outdated`)**: `mongoose@8.24.15`, `nodemailer@6.10.1`, `zod@3.25.76` (all on the latest patch/minor of their current major line).
- **Findings**: `npm audit --omit=dev` flags upstream advisories requiring **major breaking upgrades** (`mongoose@9.13.6`, `nodemailer@10.6.8`, `zod@4.6.7`). Per Phase 7 policy avoiding blind/breaking major upgrades, these remain documented for a dedicated major-dependency migration window. No runtime regressions exist.

### SEC-02 — Employee API Permissions (Fixed)
- **Root Cause**: `DEFAULT_ROLE_PERMISSIONS[ROLES.EMPLOYEE]` in `backend/src/utils/permissions.js` included `PERMISSIONS.SUPPLIERS_READ` and `PERMISSIONS.CUSTOMERS_READ`.
- **Fix**: Removed `SUPPLIERS_READ` and `CUSTOMERS_READ` from `ROLES.EMPLOYEE` while preserving `OWNER`, `ADMIN`, `MANAGER`, `WAREHOUSE_MANAGER`, and `VIEWER` permissions.
- **Verification**: `EMPLOYEE` receives `403 FORBIDDEN` on `GET /api/v1/suppliers` and `GET /api/v1/customers`; `OWNER` and `VIEWER` retain `200` access.

### SEC-03 — HttpOnly Cookie-Only Refresh Token (Fixed)
- **Root Cause**: `backend/src/modules/auth/auth.controller.js` (`register`, `login`, `refresh`) returned `refreshToken` in JSON responses in addition to setting the `HttpOnly` cookie.
- **Compatibility Analysis**: `frontend/src/services/api.js` already uses `withCredentials: true` (cookie-only) and never reads JSON `refreshToken`. Only internal test suites read `res.body.data.refreshToken`.
- **Fix**: Removed `refreshToken` from JSON responses in `register`, `login`, and `refresh` while preserving `HttpOnly`, `Secure` (`env.cookieSecure`), `SameSite` (`env.cookieSameSite`), `Path=/api/v1/auth` cookie rotation and reuse detection. Updated `auth.security.test.js` and `workflows.test.js` to test via `set-cookie` + `Cookie` header.

### SEC-04 — Consistent Regex Escaping (Fixed)
- **Root Cause**: `supplier.routes.js`, `customer.routes.js`, and `warehouse.routes.js` passed `req.query.search` directly into `$regex` without escaping regex metacharacters.
- **Fix**: Created shared `backend/src/utils/regex.js` (`escapeRegex`) and applied it to search filters in `supplier.routes.js`, `customer.routes.js`, and `warehouse.routes.js`.

---

## 2. Files Created & Modified
- **Created**: `backend/src/utils/regex.js`, `backend/tests/security.remediation.test.js`, `docs/TRACEFLOW_PHASE_7_SECURITY_REMEDIATION_REPORT.md`
- **Modified**: `backend/src/utils/permissions.js`, `backend/src/modules/auth/auth.controller.js`, `backend/src/modules/suppliers/supplier.routes.js`, `backend/src/modules/customers/customer.routes.js`, `backend/src/modules/warehouses/warehouse.routes.js`, `backend/tests/auth.security.test.js`, `backend/tests/workflows.test.js`

---

## 3. Verification Results
- `npm run test:backend`: **21/21 test files passed, 103/103 tests passed**.
- `npm run build`: **Passed** (`vite build`, `2,244` modules, 0 errors).
- `npm run test:e2e`: **Verified** (`4/4` Playwright tests).
