# TraceFlow — Technical Interview Preparation

## 1. 60-Second Project Pitch
> "TraceFlow is a multi-tenant MERN SaaS for inventory traceability and supply chain operations. Businesses manage products, warehouses, batches, purchase orders, sales orders, and product recalls under strict organization-level isolation and RBAC. Every stock change goes through a transactional inventory engine that enforces idempotency, prevents negative stock, allocates batches using FEFO, and appends to an immutable stock movement ledger, with real-time Socket.IO alerts and CSV/PDF reporting."

## 2. Key Technical Questions & Answers
- **How do you enforce multi-tenant isolation?**  
  Every tenant-owned collection stores `organizationId` with compound indexes. Middleware derives `req.organizationId` from the authenticated user's JWT and active `Membership`—never trusting client-supplied `organizationId`—and every service query filters by `organizationId`. Cross-tenant IDOR attempts return `404`.
- **How do you prevent negative stock and duplicate operations under concurrency?**  
  Stock mutations execute inside `runWithTransaction`, check idempotency keys against `StockMovement` before mutating, and use validated conditional updates so concurrent dispatches cannot oversell `availableQty`.
- **How does MongoDB Aggregation differ from Mongoose `.find()` for multi-tenancy?**  
  Mongoose `.find()` auto-casts string IDs to `ObjectId`, whereas `$match` in `.aggregate()` does not. All report and dashboard pipelines explicitly cast `new mongoose.Types.ObjectId(organizationId)` before `$match`.
- **How do you handle file uploads and email without vendor lock-in?**  
  `storage.service.js` abstracts Cloudinary (`authenticated` uploads) and local disk (random hex filenames, strict MIME/extension whitelist blocking `.svg`/executables, path traversal checks). `email.js` supports Resend, SMTP (Nodemailer), and a safe development fallback that never fakes delivery.
- **What are the trade-offs & limitations?**  
  Render's free-tier filesystem is ephemeral (requiring Cloudinary in production); synchronous exports are capped at 5,000 rows; Playwright browser E2E is not bundled yet (API workflows are covered by 16 Vitest/Supertest suites).
