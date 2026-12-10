import 'dotenv/config';
import http from 'http';

import { connectDB } from './config/db.js';
import { createApp, getAllowedOrigins } from './app.js';
import { createSocketServer } from './socket.js';
import { runMigrations } from './migrations.js';

if (!process.env.JWT_SECRET) {
  console.error('[boot] JWT_SECRET is missing. Set it in your environment variables.');
  process.exit(1);
}

const app = createApp();
const server = http.createServer(app);
const io = createSocketServer(server, { origins: getAllowedOrigins() });
app.set('io', io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, async () => {
  console.log(`API listening on port ${PORT}`);
  const connected = await connectDB(process.env.MONGO_URI);
  if (connected) await runMigrations();
});

function shutdown(signal) {
  console.log(`[boot] ${signal} received, closing server`);
  io.close();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
