# TraceFlow — REST API Documentation

Base URL: `/api/v1`

All responses follow a consistent envelope:
```json
{
  "success": true,
  "message": "Success",
  "data": {},
  "meta": { "page": 1, "limit": 20, "total": 100, "totalPages": 5 }
}
```

Error responses follow:
```json
{
  "success": false,
  "message": "Something went wrong",
  "code": "VALIDATION_ERROR",
  "errors": [{ "path": "email", "message": "Invalid email" }]
}
```

## Endpoints

### Health
- `GET /health` & `GET /api/v1/health` — Returns `{ status, dbConnected, database, environment, timestamp }` plus `X-Request-Id` header.

### Authentication (`/auth`)
- `POST /auth/register` — Register new organization + owner account (supports `confirmPassword`).
- `POST /auth/login` — Authenticate and receive access token + HttpOnly refresh cookie.
- `POST /auth/refresh` — Rotate refresh token (with reuse detection).
- `POST /auth/logout` — Revoke current refresh token family and clear cookie.
- `POST /auth/logout-all` — Revoke all active refresh token sessions for the user.
- `GET /auth/me` — Current authenticated user & permissions.
- `PATCH /auth/me` — Safe profile update (`name` only; rejects role/status fields).
- `POST /auth/change-password` — Verify current password, update hash, and revoke sessions.
- `POST /auth/forgot-password` — Request expiring single-use password reset token (dev-only response in non-production when SMTP is unconfigured).
- `POST /auth/reset-password` — Reset password using token.
- `POST /auth/verify-email` — Verify email with token.

### Organizations, Memberships, Invitations & Roles
- `GET /organizations`, `POST /organizations`, `GET /organizations/:id`, `PATCH /organizations/:id`, `POST /organizations/:id/switch`
- `GET /organizations/current`, `PATCH /organizations/current`
- `GET /organizations/:id/members`, `PATCH /organizations/:id/members/:memberId`, `DELETE /organizations/:id/members/:memberId`
- `GET /organizations/:id/invitations`, `POST /organizations/:id/invitations`, `DELETE /organizations/:id/invitations/:invitationId`, `POST /organizations/invitations/accept`
- `GET /users`, `POST /users`, `PATCH /users/:id`
- `GET /roles`, `POST /roles`, `PATCH /roles/:id`

### Master Data
- `GET /categories`, `POST /categories`, `GET /categories/:id`, `PATCH /categories/:id`, `DELETE /categories/:id` (hierarchical categories, circular reference guard, dependency check with optional `?reassignTo=`).
- `GET /products`, `POST /products`, `GET /products/:id`, `GET /products/:id/qr`, `PATCH /products/:id`, `DELETE /products/:id` (search by name/SKU/barcode, filter by categoryId/brand/status/lowStock, sort & paginate, safe archival).
- `GET /warehouses`, `POST /warehouses`, `GET /warehouses/:id`, `PATCH /warehouses/:id`, `DELETE /warehouses/:id` (metrics, low stock, movements, transfers, safe archival).
- `GET /locations`, `POST /locations`
- `GET /suppliers`, `POST /suppliers`, `GET /suppliers/:id`, `PATCH /suppliers/:id`, `DELETE /suppliers/:id` (purchase order metrics, supplied products, safe archival).
- `GET /customers`, `POST /customers`, `PATCH /customers/:id`

### Inventory, Batches & Traceability
- `GET /inventory` — Current warehouse balances with computed `stockStatus` (`OUT_OF_STOCK`, `LOW_STOCK`, `HEALTHY`, `OVERSTOCKED`), search, warehouse/status filters, and pagination.
- `GET /inventory/summary`, `GET /inventory/:id`, `GET /inventory/product/:productId`, `GET /inventory/warehouse/:warehouseId`
- `POST /inventory/adjustments` — Controlled increase/decrease adjustments with reason, notes, idempotency key, and audit trail.
- `POST /inventory/reserve` & `POST /inventory/release` — Atomic stock reservation & release.
- `POST /inventory/receive` — Receive stock & create/update batch (supports `idempotencyKey`).
- `POST /inventory/dispatch` — Dispatch stock via FEFO/FIFO (blocks recalled/quarantined batches).
- `GET /inventory/movements` & `GET /inventory/movements/:id` — Read-only immutable stock movement ledger (`quantityBefore`, `quantityAfter`, `direction`).
- `GET /stock-movements` — Read-only immutable stock movement ledger alias.
- `GET /batches`, `POST /batches` (creates batch via inventory service), `GET /batches/expiring?days=30`, `GET /batches/expired`, `GET /batches/:id`, `GET /batches/:id/qr`, `GET /batches/:id/timeline` (and `/traceability` alias), `PATCH /batches/:id/status`

### Orders, Transfers & Recalls
- `GET /purchase-orders`, `POST /purchase-orders`, `GET /purchase-orders/:id`, `PATCH /purchase-orders/:id`, `POST /purchase-orders/:id/submit`, `POST /purchase-orders/:id/approve`, `POST /purchase-orders/:id/receive` (supports partial receiving & `idempotencyKey`), `POST /purchase-orders/:id/cancel`, `POST /purchase-orders/:id/complete`
- `GET /sales-orders`, `POST /sales-orders`, `GET /sales-orders/:id`, `PATCH /sales-orders/:id`, `POST /sales-orders/:id/confirm` (reserves stock), `POST /sales-orders/:id/fulfill` (supports partial fulfillment), `POST /sales-orders/:id/cancel` (releases remaining reservations), `POST /sales-orders/:id/reserve`, `POST /sales-orders/:id/dispatch`, `POST /sales-orders/:id/deliver`
- `GET /customers`, `POST /customers`, `GET /customers/:id`, `PATCH /customers/:id`, `DELETE /customers/:id` (safe archival)
- `GET /transfers`, `POST /transfers`, `POST /transfers/:id/approve`, `POST /transfers/:id/dispatch`, `POST /transfers/:id/receive`
- `POST /codes/products/:productId`, `POST /codes/batches/:batchId`, `POST /codes/warehouses/:warehouseId` — Generate non-sensitive QR payloads (`traceflow://TYPE/ID`) and printable label metadata.
- `GET /codes/lookup/:code` — Tenant-scoped lookup by QR URI, SKU, barcode, batch number, or warehouse code.
- `GET /recalls`, `POST /recalls` (supports `DRAFT` or `ACTIVE`), `GET /recalls/:id`, `POST /recalls/:id/activate`, `POST /recalls/:id/resolve`, `POST /recalls/:id/cancel`, `PATCH /recalls/:id/status`

### Dashboard, Notifications, Analytics & Audit
- `GET /dashboard/overview` — Tenant-scoped KPIs (`totalProducts`, `totalWarehouses`, `totalInventoryUnits`, `totalInventoryValue`, `lowStockProducts`, `outOfStockProducts`, `pendingPurchaseOrders`, `pendingSalesOrders`, `expiringBatchesCount`). Supports `warehouseId`, `category`, `startDate`, `endDate`.
- `GET /dashboard/inventory-summary` — Aggregated `valueByWarehouse`, `distributionByCategory`, and `healthBreakdown`.
- `GET /dashboard/order-summary` — PO/SO counts by status, `monthlyOrderTrends`, and `recentOrders`.
- `GET /dashboard/stock-movements` — Daily inbound/outbound movement trends.
- `GET /dashboard/low-stock` — Paginated low-stock & out-of-stock alerts.
- `GET /dashboard/recent-activity` — Paginated organization activity feed (`StockMovement` + `AuditLog`).
- `GET /notifications` (paginated, supports `unreadOnly=true`, `eventType`), `GET /notifications/unread-count`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`, `DELETE /notifications/:id`
- Socket.IO: authenticated handshake (`auth: { token, organizationId }`), joins `org:<organizationId>` and `user:<userId>` rooms, emits `notification:new`.
- `GET /analytics/dashboard`
- `GET /audit-logs`


---

## Reports, Analytics & Data Export (`/api/v1/reports`) — Prompt 16

All report endpoints require `authenticate` and `analytics.read` permission, and are strictly scoped to `req.organizationId`.

### Endpoints
- `GET /api/v1/reports/inventory` — Current stock by product & warehouse with unit cost valuation
- `GET /api/v1/reports/stock-movements` — Immutable stock movement ledger report with type summary
- `GET /api/v1/reports/sales` — Sales order lifecycle, fulfillment counts, and top products
- `GET /api/v1/reports/purchases` — Purchase order lifecycle, ordered vs. received quantities & values
- `GET /api/v1/reports/warehouse` — Warehouse-level stock & valuation breakdown
- `GET /api/v1/reports/low-stock` — Active products at or below `minStockLevel` (`OUT_OF_STOCK` / `LOW_STOCK`)
- `GET /api/v1/reports/expiry` — Expired, expiring-within-30-days, and quarantined batches
- `GET /api/v1/reports/recalls` — Recall summary, quarantined & dispatched quantities
- `GET /api/v1/reports/valuation` — Weighted unit cost valuation (`onHandQty * product.unitCost`)
- `GET /api/v1/reports/:type/export?format=csv|pdf` — Streams CSV (`text/csv`) or PDF (`application/pdf`, generated via `pdfkit`, bounded to 5,000 rows)

### Supported Query Filters
- `warehouseId`, `productId`, `supplierId`, `customerId`, `category`, `status`, `startDate`, `endDate`, `page`, `limit`


---

## Settings, Preferences, Integrations & File Uploads — Prompt 17

### Settings & Integrations (`/api/v1/settings`)
- `GET /api/v1/settings/organization` (`org:read`) — Retrieve organization profile & operational settings
- `PATCH /api/v1/settings/organization` (`org:update`) — Update organization profile, address, currency, timezone, dateFormat, allocation strategy, expiry alert window, and order prefixes
- `GET /api/v1/settings/preferences` (`authenticate`) — Retrieve current user's personal preferences
- `PATCH /api/v1/settings/preferences` (`authenticate`) — Update current user's personal timezone, dateFormat, notification & dashboard preferences
- `GET /api/v1/settings/integrations` (`org:read`) — Sanitized status of email, storage, MongoDB, and Socket.IO providers (no secrets returned)
- `POST /api/v1/settings/integrations/test-email` (`org:update`) — Send test email via active provider and return acceptance/fallback status

### File Uploads (`/api/v1/files`)
- `GET /api/v1/files` (`org:read`) — List tenant-scoped file records (filterable by `entityType`, `entityId`)
- `POST /api/v1/files/upload` (`products:write`) — Multipart upload (`file`, `entityType`, `entityId`, `isPrivate`) validated for MIME, extension, and size
- `GET /api/v1/files/:id/download` (`org:read`) — Authorized tenant-scoped file download
- `DELETE /api/v1/files/:id` (`org:update`) — Delete file from storage provider and MongoDB
