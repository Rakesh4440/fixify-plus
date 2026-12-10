/**
 * Runs the API against a throwaway in-memory MongoDB with demo data.
 * Great for trying the app locally without a MongoDB Atlas account:
 *
 *   npm run dev:demo
 *
 * Data is lost when the process stops.
 */
import { MongoMemoryServer } from 'mongodb-memory-server-core';

const mongo = await MongoMemoryServer.create();
process.env.MONGO_URI = mongo.getUri('fixifyplus');
process.env.JWT_SECRET ||= 'local-demo-secret-change-me';
process.env.CORS_ORIGIN ||= 'http://localhost:5173';
process.env.FRONTEND_URL ||= 'http://localhost:5173';

const { connectDB } = await import('../src/config/db.js');
await connectDB(process.env.MONGO_URI, { maxRetries: 1 });
const { seedDemoData } = await import('../src/seed.js');
await seedDemoData();

await import('../src/server.js');

const stop = async () => {
  await mongo.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
