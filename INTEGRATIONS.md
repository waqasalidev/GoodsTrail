# TraceFlow External Integrations Guide

## 1. File Storage (`CLOUDINARY_*` / `LOCAL_UPLOAD_DIR`)
TraceFlow uses a provider-abstracted storage layer (`backend/src/modules/files/storage.service.js`):
- **Local Development Storage (Default)**: When `CLOUDINARY_*` variables are empty, files are stored on local disk inside `LOCAL_UPLOAD_DIR/<organizationId>/` with random `crypto.randomBytes(16)` filenames.
  - **Important Deployment Warning**: Render and similar PaaS containers use **ephemeral local filesystems**. Files stored locally will be lost on container restart or redeploy. Configure Cloudinary for persistent production uploads.
- **Cloudinary (Optional Production Object Storage)**:
  Set:
  - `CLOUDINARY_CLOUD_NAME`
  - `CLOUDINARY_API_KEY`
  - `CLOUDINARY_API_SECRET`
  Uploads use `type: authenticated` so private tenant documents are never exposed publicly without authorization.
- **Security Controls**:
  - Allowed extensions: `.jpg`, `.jpeg`, `.png`, `.webp`, `.pdf`, `.csv`, `.xlsx`.
  - `.svg`, `.exe`, `.sh`, `.bat`, `.js`, `.html`, `.php` are rejected.
  - Maximum upload size: `UPLOAD_MAX_SIZE_MB` (default `5` MB).
  - Path traversal is blocked on both upload and download.

## 2. Email Delivery (`SMTP_*` or `RESEND_API_KEY`)
TraceFlow uses a provider-independent email service (`backend/src/utils/email.js`):
- **Resend**: Set `RESEND_API_KEY` and `RESEND_FROM`.
- **SMTP (Nodemailer)**: Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`.
- **Development / Fallback Mode**: If neither is configured, the server runs normally, logs `[Email Fallback]`, and returns `{ delivered: false, fallback: true }` without falsely claiming delivery.
