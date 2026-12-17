import mongoose from 'mongoose';

export const getHealthStatus = (_req, res) => {
  const dbState = mongoose.connection.readyState;
  return res.status(200).json({
    success: true,
    service: 'TraceFlow API',
    status: 'ok',
    dbConnected: dbState === 1,
    timestamp: new Date().toISOString(),
  });
};
