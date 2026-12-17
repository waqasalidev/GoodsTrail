# TraceFlow — Features Overview

1. **Authentication & Session Security**: Registration, login, rotating HttpOnly refresh cookies, logout/logout-all, password reset tokens.
2. **Multi-Tenancy & RBAC**: 7 roles, granular permissions, organization switching, email invitations, audit logging.
3. **Dashboard & Analytics**: Real-time KPIs, low-stock alerts, warehouse valuation, order summaries, date & warehouse filters.
4. **Catalog & Network**: Products (unique SKU/barcode), hierarchical Categories, Warehouses, Suppliers, Customers.
5. **Inventory Engine & Ledger**: Adjustments, reservations, releases, warehouse transfers, immutable `StockMovement` history.
6. **Purchase & Sales Orders**: Validated state machines (`DRAFT -> SUBMITTED -> APPROVED -> RECEIVED` and `DRAFT -> CONFIRMED -> FULFILLED`), partial receiving/fulfillment, idempotency.
7. **Batch Tracking & FEFO**: Expiry status tracking, FEFO allocation, batch timeline, expiry dashboard.
8. **QR Codes, Barcode Scanner & Recalls**: Authenticated QR generation & lookup, camera/manual scanner, recall quarantine & dispatch blocking.
9. **Real-Time Notifications**: Socket.IO rooms scoped by organization and user, unread badge, mark-read, deduplication.
10. **Reports & Exports**: 9 MongoDB aggregation reports with CSV & PDF streaming exports.
11. **Settings, Integrations & File Uploads**: Org settings, personal preferences, integration status, test email, private tenant file attachments.
