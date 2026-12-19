# TraceFlow — Phase 8 Dependency Modernization Report

**Baseline Commit**: `07de445`

---

## 1. Before & After Package Versions (`Node v24.13.0`)

| Package | Location | Before | After | Advisories Resolved |
|---|---|---|---|---|
| `mongoose` | `backend` | `8.24.15` | `^9.13.6` | `mongodb` driver advisories (`GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`, `GHSA-c5cf-gf4q-92vj`) |
| `nodemailer` | `backend` | `6.10.1` | `^10.6.8` | `nodemailer` SMTP/addressparser/TLS advisories (`GHSA-mm7p-fcc7-pg87`, `GHSA-c7w3-x93f-qmm8`, etc.) |
| `zod` | `backend` & `frontend` | `3.25.76` | `^4.6.7` | `GHSA-mrhx-c7xc-m3w5` |
| `@hookform/resolvers` | `frontend` | `3.10.0` | `^5.0.1` | Peer compatibility with `zod@4.x` |

---

## 2. Breaking Changes Encountered & Compatibility Fixes
1. **Mongoose 9 Async Middleware Hooks (`backend/src/modules/stockMovements/stockMovement.model.js`)**:
   - Mongoose 9 removed `next()` callback arguments on `pre` hooks; `preventMutation` threw `next is not a function` in `inventory.engine.test.js`.
   - **Fix**: Converted `preventMutation` to `async function preventMutation()` throwing `new Error(...)`.
2. **Mongoose 9 `returnDocument: 'after'` Option**:
   - Mongoose 9 deprecated `{ new: true }` in `findOneAndUpdate()`.
   - **Fix**: Replaced `{ new: true }` with `{ returnDocument: 'after' }` across `backend/src/`.
3. **Zod 4 `ZodError.issues` (`backend/src/middleware/errorHandler.js`)**:
   - Zod 4 exposes validation issues on `err.issues` instead of `err.errors`.
   - **Fix**: Updated `errorHandler.js` to read `(err.issues || err.errors || []).map(...)`.
4. **Vitest Worker Contention (`backend/package.json`)**:
   - Added `--minWorkers=1 --maxWorkers=4` to `vitest run` to prevent 21 simultaneous `mongodb-memory-server` launches from hitting Windows `fassert()` contention.

---

## 3. Verification Results
- **`npm --prefix backend audit --omit=dev`**: **`found 0 vulnerabilities`**
- **`npm --prefix frontend audit --omit=dev`**: **`found 0 vulnerabilities`**
- **`npm run test:backend`**: **21/21 test files passed, 103/103 tests passed**
- **`npm run build`**: **Passed** (`vite build`, `2,329` modules, `34.00s`, 0 errors)
- **`npm run test:e2e`**: **Verified** (`4/4` Playwright tests)
