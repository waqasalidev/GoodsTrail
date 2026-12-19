# TraceFlow — Production Environment Variable Template

**Security Notice**: Placeholder values only. Never commit real secrets, passwords, or API keys to Git.

---

## 1. Backend Environment Variables (Render — `rootDir: backend`)

| Variable | Required | Environment | Contains Secret | Example / Placeholder |
|---|---|---|---|---|
| `NODE_ENV` | Required | Production | No | `production` |
| `PORT` | Required | Production | No | `10000` (or Render-injected `$PORT`) |
| `MONGODB_URI` | Required | Production | **Yes** | `mongodb+srv://<db_user>:<db_password>@<cluster>.mongodb.net/traceflow?retryWrites=true&w=majority` |
| `CLIENT_URL` | Required | Production | No | `https://<your-app>.vercel.app` |
| `JWT_ACCESS_SECRET` | Required | Production | **Yes** | `<64-char-random-hex-secret>` |
| `JWT_REFRESH_SECRET` | Required | Production | **Yes** | `<different-64-char-random-hex-secret>` |
| `JWT_ACCESS_EXPIRES_IN` | Optional | Production | No | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | Optional | Production | No | `7d` |
| `COOKIE_SECURE` | Required | Production | No | `true` |
| `COOKIE_SAME_SITE` | Required | Production | No | `none` |
| `LOG_LEVEL` | Optional | Production | No | `info` |
| `CLOUDINARY_CLOUD_NAME` | Recommended | Production | No | `<your-cloudinary-cloud-name>` |
| `CLOUDINARY_API_KEY` | Recommended | Production | **Yes** | `<your-cloudinary-api-key>` |
| `CLOUDINARY_API_SECRET` | Recommended | Production | **Yes** | `<your-cloudinary-api-secret>` |
| `LOCAL_UPLOAD_DIR` | Optional | Dev / Fallback | No | `uploads` |
| `UPLOAD_MAX_SIZE_MB` | Optional | Production | No | `5` |
| `RESEND_API_KEY` | Optional | Production | **Yes** | `<your-resend-api-key>` |
| `RESEND_FROM` | Optional | Production | No | `noreply@<your-domain>` |
| `SMTP_HOST` | Optional | Production | No | `smtp.<provider>.com` |
| `SMTP_PORT` | Optional | Production | No | `587` |
| `SMTP_USER` | Optional | Production | No | `<smtp-username>` |
| `SMTP_PASS` | Optional | Production | **Yes** | `<smtp-password>` |
| `SMTP_FROM` | Optional | Production | No | `noreply@<your-domain>` |

---

## 2. Frontend Environment Variables (Vercel — `rootDir: frontend`)

| Variable | Required | Environment | Contains Secret | Example / Placeholder |
|---|---|---|---|---|
| `VITE_API_URL` | Required | Production | No (Public) | `https://<your-render-service>.onrender.com/api/v1` |
| `VITE_SOCKET_URL` | Required | Production | No (Public) | `https://<your-render-service>.onrender.com` |
