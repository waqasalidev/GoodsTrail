import dotenv from 'dotenv';
import { z } from 'zod';

if (process.env.NODE_ENV !== 'test') {
  dotenv.config();
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/traceflow'),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  JWT_SECRET: z.string().min(16).optional(),
  JWT_ACCESS_SECRET: z.string().min(16).optional(),
  JWT_REFRESH_SECRET: z.string().min(16).optional(),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'silent']).default('info'),
  COOKIE_SECURE: z.string().optional(),
  COOKIE_SAME_SITE: z.string().default('lax'),
  SMTP_HOST: z.string().default(''),
  SMTP_PORT: z.coerce.number().int().default(587),
  SMTP_USER: z.string().default(''),
  SMTP_PASS: z.string().default(''),
  SMTP_FROM: z.string().default('noreply@traceflow.app'),
  RESEND_API_KEY: z.string().default(''),
  RESEND_FROM: z.string().default('noreply@traceflow.app'),
  CLOUDINARY_CLOUD_NAME: z.string().default(''),
  CLOUDINARY_API_KEY: z.string().default(''),
  CLOUDINARY_API_SECRET: z.string().default(''),
  LOCAL_UPLOAD_DIR: z.string().default('uploads'),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().positive().default(5),
});

const parsed = envSchema.parse(process.env);

if (parsed.NODE_ENV === 'production') {
  if (!parsed.JWT_ACCESS_SECRET && !parsed.JWT_SECRET) {
    throw new Error('JWT_ACCESS_SECRET (or JWT_SECRET) is required in production');
  }
  if (!parsed.JWT_REFRESH_SECRET) {
    throw new Error('JWT_REFRESH_SECRET is required in production');
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is required in production');
  }
}

export const env = {
  nodeEnv: parsed.NODE_ENV,
  port: parsed.PORT,
  mongodbUri: parsed.MONGODB_URI,
  clientUrl: parsed.CLIENT_URL,
  jwtAccessSecret:
    parsed.JWT_ACCESS_SECRET ||
    parsed.JWT_SECRET ||
    'dev_access_secret_change_in_production_32chars',
  jwtRefreshSecret:
    parsed.JWT_REFRESH_SECRET || 'dev_refresh_secret_change_in_production_32chars',
  jwtAccessExpiresIn: parsed.JWT_ACCESS_EXPIRES_IN,
  jwtRefreshExpiresIn: parsed.JWT_REFRESH_EXPIRES_IN,
  logLevel: parsed.NODE_ENV === 'test' ? 'silent' : parsed.LOG_LEVEL,
  cookieSecure: parsed.COOKIE_SECURE === 'true',
  cookieSameSite: parsed.COOKIE_SAME_SITE,
  smtpHost: parsed.SMTP_HOST,
  smtpPort: parsed.SMTP_PORT,
  smtpUser: parsed.SMTP_USER,
  smtpPass: parsed.SMTP_PASS,
  smtpFrom: parsed.SMTP_FROM,
  resendApiKey: parsed.RESEND_API_KEY,
  resendFrom: parsed.RESEND_FROM,
  cloudinaryCloudName: parsed.CLOUDINARY_CLOUD_NAME,
  cloudinaryApiKey: parsed.CLOUDINARY_API_KEY,
  cloudinaryApiSecret: parsed.CLOUDINARY_API_SECRET,
  localUploadDir: parsed.LOCAL_UPLOAD_DIR,
  uploadMaxSizeBytes: Math.round(parsed.UPLOAD_MAX_SIZE_MB * 1024 * 1024),
};
