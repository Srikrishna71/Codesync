import express from 'express';
import cors from 'cors';
import { createServer } from 'http';

import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { connectDb } from './config/db.js';
import healthRoutes from './routes/healthRoutes.js';
import authRoutes from './routes/authRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';
import { initSocketServer } from './sockets/index.js';
import roomPersistenceService from './services/roomPersistenceService.js';

if (env.nodeEnv === 'production' && env.jwtSecret === 'dev-only-insecure-secret-change-me') {
  logger.error(
    'JWT_SECRET is still the development default in a production environment. Set a real secret before deploying.'
  );
}

const app = express();

app.use(cors({ origin: env.clientOrigin }));
app.use(express.json());

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/dashboard', dashboardRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

const httpServer = createServer(app);
initSocketServer(httpServer);

await connectDb();

// Feature 2: automatically clean up inactive rooms. No-ops entirely when
// no database is configured (roomPersistenceService checks isDbConnected()
// internally), so this is safe to always schedule.
const CLEANUP_INTERVAL_MS = 60 * 60 * 1000; // hourly
setInterval(() => {
  roomPersistenceService.cleanupInactiveRooms();
}, CLEANUP_INTERVAL_MS).unref();

httpServer.listen(env.port, () => {
  logger.info(`CodeSync server running on port ${env.port} [${env.nodeEnv}]`);
});
