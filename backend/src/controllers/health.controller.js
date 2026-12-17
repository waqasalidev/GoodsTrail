import mongoose from 'mongoose';
import { env } from '../config/env.js';

export const getHealthStatus = (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  return res.status(200).json({
    success: true,
    message: 'Health check completed',
    data: {
      service: 'TraceFlow API',
      status: 'ok',
      dbConnected,
      database: dbConnected ? 'connected' : 'disconnected',
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
    },
  });
};
