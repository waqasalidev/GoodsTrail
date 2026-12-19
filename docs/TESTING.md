# Testing Guide

TraceFlow keeps normal development (`:5000` / `:5173` / Atlas) strictly isolated from automated tests.

## Commands
- **Backend Unit & Integration Suite (16 suites, 81 tests):**
  ```bash
  npm run test:backend
  ```
  Runs Vitest + Supertest against an isolated `mongodb-memory-server` instance.
- **Playwright Browser E2E Suite:**
  ```bash
  npm run test:e2e
  ```
  Automatically starts `backend/src/scripts/e2eServer.js` (port `5055`, in-memory MongoDB seeded with Northstar demo data) and Vite on port `5175`, runs Chromium tests in `e2e/traceflow.spec.js`, and shuts down cleanly without touching your development or production database.
- **Run Full Regression (`test:backend` + `build` + `test:e2e`):**
  ```bash
  npm run test:all
  ```
