import http from 'http';
import mongoose from 'mongoose';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocketServer } from './sockets/index.js';
import { startScheduledJobs } from './jobs/index.js';

let httpServer = null;
let jobInterval = null;
let isShuttingDown = false;

const shutdown = async (signal) => {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(JSON.stringify({ level: 'info', message: `Received ${signal}, shutting down gracefully...` }));
  const forceTimer = setTimeout(() => process.exit(1), 10000);
  forceTimer.unref();

  if (jobInterval) clearInterval(jobInterval);
  if (httpServer) {
    await new Promise((resolve) => httpServer.close(resolve));
  }
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
  process.exit(0);
};

const startServer = async () => {
  await connectDB(env.mongodbUri);
  console.log(JSON.stringify({ level: 'info', message: 'Connected to MongoDB' }));

  const app = createApp();
  httpServer = http.createServer(app);
  initSocketServer(httpServer);
  jobInterval = startScheduledJobs();

  httpServer.listen(env.port, '0.0.0.0', () => {
    console.log(
      JSON.stringify({
        level: 'info',
        message: `TraceFlow API running on 0.0.0.0:${env.port} (${env.nodeEnv})`,
      })
    );
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => {
  console.error(JSON.stringify({ level: 'error', message: 'Unhandled Rejection', error: err?.message }));
  shutdown('unhandledRejection');
});

startServer().catch((err) => {
  console.error(JSON.stringify({ level: 'fatal', message: 'Failed to start TraceFlow server', error: err?.message }));
  process.exit(1);
});
