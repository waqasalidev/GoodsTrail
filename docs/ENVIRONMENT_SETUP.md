# Environment Configuration

## Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`:

| Variable | Required | Default / Example | Description |
|---|---|---|---|
| `NODE_ENV` | Yes | `development` | `development`, `test`, or `production` |
| `PORT` | Yes | `5000` | Express & Socket.IO server port |
| `MONGODB_URI` | Yes | `mongodb+srv://...` | MongoDB Atlas or local MongoDB URI |
| `CLIENT_URL` | Yes | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `JWT_ACCESS_SECRET` | Yes (Prod) | 32+ char hex | Secret for short-lived access tokens |
| `JWT_REFRESH_SECRET` | Yes (Prod) | 32+ char hex | Separate secret for refresh token rotation |
| `JWT_ACCESS_EXPIRES_IN` | No | `15m` | Access token lifetime |
| `JWT_REFRESH_EXPIRES_IN` | No | `7d` | Refresh token lifetime |
| `COOKIE_SECURE` | Yes (Prod) | `false` (`true` in prod) | Secure flag on HttpOnly refresh cookies |
| `COOKIE_SAME_SITE` | Yes (Prod) | `lax` (`none` cross-site) | SameSite cookie policy |
| `LOG_LEVEL` | No | `info` | Structured logger level |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Optional | empty | SMTP email transport (Nodemailer) |
| `RESEND_API_KEY`, `RESEND_FROM` | Optional | empty | Resend HTTP email API |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Optional | empty | Persistent authenticated cloud file storage |
| `LOCAL_UPLOAD_DIR` | No | `uploads` | Local upload directory fallback in development |
| `UPLOAD_MAX_SIZE_MB` | No | `5` | Max upload size per file |

## Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:

| Variable | Default | Description |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api/v1` | Backend REST API base URL |
| `VITE_SOCKET_URL` | `http://localhost:5000` | Backend Socket.IO URL |

> Never put backend secrets (`JWT_*`, `MONGODB_URI`, `CLOUDINARY_API_SECRET`, `RESEND_API_KEY`) in `frontend/.env`.
