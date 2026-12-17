# TraceFlow — Security Architecture

1. **Tenant Isolation & Membership Enforcement**:
   - `req.organizationId` is derived solely from the verified JWT/header and server-side `Membership` lookup (`status: 'ACTIVE'`) in [auth.js](file:///d:/TraceFlow/backend/src/middleware/auth.js). Client-supplied `organizationId` payloads are ignored, and suspended or non-member access is rejected (`403 MEMBERSHIP_REQUIRED` / `403 MEMBERSHIP_SUSPENDED`).
   - Reusable `tenantQuery.js` helpers (`findTenantDoc`, `updateTenantDoc`, `deleteTenantDoc`) enforce `organizationId` on every query.
   - Last-owner protection prevents removing, demoting, or suspending the sole active `OWNER` of an organization.
   - Invitations use single-use SHA-256 hashed tokens with 7-day expiry and strict email identity verification on acceptance.
2. **Authentication & Token Hygiene**:
   - Passwords hashed with `bcryptjs` (12 salt rounds); `passwordHash` has `select: false`.
   - Short-lived JWT access tokens (`15m`, `JWT_ACCESS_SECRET`) kept in frontend memory only (never in `localStorage`) + rotating refresh tokens (`7d`, `JWT_REFRESH_SECRET`) stored as SHA-256 hashes in MongoDB and delivered via `HttpOnly`, `SameSite` cookies (`COOKIE_SECURE=true` in production).
   - Refresh token reuse detection revokes the entire token family immediately; `POST /auth/logout-all` revokes all active user sessions.
   - `PATCH /auth/me` strictly permits safe profile fields (`name`) and rejects privilege/status escalation fields.
3. **Authorization (RBAC)**: Permission-based middleware (`requirePermission(...)`) enforces granular permissions on every route.
4. **Input Validation & Sanitization**:
   - Every request body is validated with `zod` schemas.
   - `sanitizeRequest` strips `$` operators and dotted keys to prevent NoSQL injection.
5. **HTTP & Transport Hardening**:
   - `helmet` security headers, strict `cors` origin allowlist, `express-rate-limit` on `/api` and stricter limits on `/auth` endpoints.
   - `1mb` JSON payload limit.
6. **QR Code Security**: QR tokens are HMAC-signed and point to authenticated app routes; no private inventory data is exposed publicly.
7. **Audit Logging**: Critical actions (registration, logins, user changes, stock adjustments, recalls) are recorded in `auditlogs`.
