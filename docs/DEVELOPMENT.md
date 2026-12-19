# Local Development Guide

## Unified Root Commands
Run all commands from the repository root (`d:\TraceFlow`):

- **Install all dependencies (root, backend, frontend):**
  ```bash
  npm run setup
  ```
- **Start Backend (`:5000`) + Frontend (`:5173`) together:**
  ```bash
  npm run dev
  ```
- **Start individually:**
  ```bash
  npm run dev:backend
  npm run dev:frontend
  ```
- **Build frontend for production:**
  ```bash
  npm run build
  ```

## Demo Data (**Northstar Distribution Group**)
Seed realistic multi-warehouse demo data (blocked automatically when `NODE_ENV=production` unless `ALLOW_DEMO_SEED_IN_PRODUCTION=true`):

```bash
npm run seed:demo
npm run seed:demo:reset
```

### Demo Accounts (Password: `NorthstarDemo#2026`)
- **Owner:** `owner@northstar.demo`
- **Admin:** `admin@northstar.demo`
- **Manager:** `manager@northstar.demo`
- **Employee:** `employee@northstar.demo`
- **Viewer:** `viewer@northstar.demo`
