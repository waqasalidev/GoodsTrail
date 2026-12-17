import { env } from '../config/env.js';

export const requestLogger = (req, res, next) => {
  if (env.logLevel === 'silent') {
    return next();
  }

  const start = process.hrtime.bigint();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    const entry = {
      level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
      requestId: req.requestId,
      method: req.method,
      route: req.originalUrl.split('?')[0],
      statusCode: res.statusCode,
      responseTimeMs: Number(durationMs.toFixed(2)),
      timestamp: new Date().toISOString(),
    };

    if (res.statusCode >= 500) {
      console.error(JSON.stringify(entry));
    } else {
      console.log(JSON.stringify(entry));
    }
  });

  return next();
};
