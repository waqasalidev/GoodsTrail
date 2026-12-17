# TraceFlow — Security Architecture

1. **Tenant Isolation**: `req.organizationId` is derived solely from the verified JWT and server-side `User` + `Organization` lookup in `middleware/auth.js`. Client-supplied `organizationId` values are ignored.
2. **Authentication & Token Hygiene**:
   - Passwords hashed with `bcryptjs` (12 salt rounds); `passwordHash` has `select: false`.
   - Short-lived JWT access tokens (`15m`) + rotating refresh tokens (`7d`) stored as SHA-256 hashes in MongoDB.
   - Refresh token reuse detection revokes the entire token family immediately.
3. **Authorization (RBAC)**: Permission-based middleware (`requirePermission(...)`) enforces granular permissions on every route.
4. **Input Validation & Sanitization**:
   - Every request body is validated with `zod` schemas.
   - `sanitizeRequest` strips `$` operators and dotted keys to prevent NoSQL injection.
5. **HTTP & Transport Hardening**:
   - `helmet` security headers, strict `cors` origin allowlist, `express-rate-limit` on `/api` and stricter limits on `/auth` endpoints.
   - `1mb` JSON payload limit.
6. **QR Code Security**: QR tokens are HMAC-signed and point to authenticated app routes; no private inventory data is exposed publicly.
7. **Audit Logging**: Critical actions (registration, logins, user changes, stock adjustments, recalls) are recorded in `auditlogs`.
