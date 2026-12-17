# TraceFlow — Testing Report

Date: 2026-12-17
Test Runner: Vitest v2.1.9 + Supertest + MongoDB Memory Server (7.0.24)

## Summary
- **Backend Integration Suite (`server/tests/workflows.test.js`)**: **9 / 9 test suites passed** (covering all 20 end-to-end scenarios).
- **Frontend Production Build (`client/npm run build`)**: **Passed** (`vite build` succeeded in 9.08s, output in `client/dist`).

## Verified Scenarios
1. Organization registration & owner account creation (`201 Created`).
2. Owner login, JWT access token issuance, refresh token rotation, and reuse detection (`401 TOKEN_REUSE_DETECTED`).
3. Employee creation & `VIEWER` role assignment.
4. RBAC enforcement (`VIEWER` blocked with `403 Forbidden` when attempting to create products).
5. Multi-warehouse, supplier, customer, and product creation with per-org SKU uniqueness (`409 DUPLICATE_KEY` on duplicate SKU).
6. Purchase Order lifecycle (`DRAFT` → `APPROVED` → `RECEIVED`) with batch creation and idempotent receiving (retry does not duplicate stock).
7. Sales Order lifecycle (`DRAFT` → `RESERVED` → `DISPATCHED`) with FEFO allocation and accurate `onHandQty` / `reservedQty` / `availableQty` updates.
8. Complete batch traceability timeline (`GET /api/v1/batches/:id/traceability`) linking Origin Supplier, PO, Warehouse, Stock Movements, and Customer Dispatches.
9. Batch recall initiation, automatic quarantine of remaining stock (`quarantinedQty`), identification of dispatched quantities, and blocking dispatch of recalled batches (`409 BATCH_NOT_ACTIVE`).
10. Unauthenticated request rejection (`401 AUTH_REQUIRED`) and cross-tenant data access denial (`404` when Org B queries Org A's resources).
11. Concurrent stock dispatch safety: two simultaneous dispatches of 60 units against 100 available units resulted in one `200` and one `409`, leaving exactly 40 units and zero negative inventory.
