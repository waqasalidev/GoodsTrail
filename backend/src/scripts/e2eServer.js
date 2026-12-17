import http from 'http';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

process.env.NODE_ENV = 'test';
process.env.PORT = '5055';
process.env.CLIENT_URL = 'http://127.0.0.1:5175,http://localhost:5175';

const { createApp } = await import('../app.js');
const { initSocketServer } = await import('../sockets/index.js');
const { seedNorthstarDemo } = await import('./seedDemo.js');

const mongod = await MongoMemoryServer.create();
await mongoose.connect(mongod.getUri());
await seedNorthstarDemo({ reset: true });

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

server.listen(5055, '127.0.0.1', () => {
  console.log('TraceFlow E2E server listening on 127.0.0.1:5055');
});

const cleanup = async () => {
  server.close();
  await mongoose.disconnect();
  await mongod.stop();
  process.exit(0);
};

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
