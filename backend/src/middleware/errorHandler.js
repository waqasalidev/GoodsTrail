import { ZodError } from 'zod';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';
import { env } from '../config/env.js';

export const notFoundHandler = (req, res, next) => {
  next(new AppError(`Route ${req.method} ${req.originalUrl} not found`, 404, 'ROUTE_NOT_FOUND'));
};

export const errorHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    return sendError(res, {
      statusCode: 400,
      message: 'Validation failed',
      code: 'VALIDATION_ERROR',
      errors: (err.issues || err.errors || []).map((e) => ({
        path: e.path.join('.'),
        message: e.message,
      })),
    });
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {});
    return sendError(res, {
      statusCode: 409,
      message: `Duplicate value for ${fields.join(', ') || 'unique field'}`,
      code: 'DUPLICATE_KEY',
      errors: [{ fields }],
    });
  }

  if (err?.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      message: `Invalid ${err.path}: ${err.value}`,
      code: 'INVALID_ID',
    });
  }

  if (err?.name === 'JsonWebTokenError' || err?.name === 'TokenExpiredError') {
    return sendError(res, {
      statusCode: 401,
      message: 'Invalid or expired authentication token',
      code: 'AUTH_INVALID_TOKEN',
    });
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message = err instanceof AppError ? err.message : 'Internal server error';
  const code = err instanceof AppError ? err.code : 'INTERNAL_ERROR';

  if (statusCode >= 500 && env.logLevel !== 'silent') {
    console.error(
      JSON.stringify({
        level: 'error',
        requestId: req.requestId,
        method: req.method,
        route: req.originalUrl.split('?')[0],
        message: err?.message,
        stack: env.nodeEnv === 'production' ? undefined : err?.stack,
        timestamp: new Date().toISOString(),
      })
    );
  }

  return sendError(res, {
    statusCode,
    message,
    code,
    details: err instanceof AppError ? err.details : undefined,
  });
};
