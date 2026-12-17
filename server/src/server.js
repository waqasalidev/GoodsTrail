import http from 'http';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { initSocketServer } from './sockets/index.js';
import { startScheduledJobs } from './jobs/index.js';

const startServer = async () => {
  await connectDB(env.mongodbUri);
  console.log('Connected to MongoDB');

  const app = createApp();
  const httpServer = http.createServer(app);
  initSocketServer(httpServer);
  startScheduledJobs();

  httpServer.listen(env.port, () => {
    console.log(`TraceFlow API running on port ${env.port} (${env.nodeEnv})`);
  });
};

startServer().catch((err) => {
  console.error('Failed to start TraceFlow server:', err);
  process.exit(1);
});
