import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from '../utils/logger.js';

let connectionState = 'disabled'; // disabled | connecting | connected | error

export function getDbStatus() {
  return connectionState;
}

export function isDbConnected() {
  return connectionState === 'connected';
}

/**
 * Connects to MongoDB if MONGO_URI is set. Never rejects/throws in a way
 * that would crash the server - a database outage should degrade the app
 * (no persistence, no auth-backed dashboard) rather than take it down
 * entirely, since the core real-time collaboration features never depended
 * on a database in Phases 1-3 and shouldn't start depending on one now.
 */
export async function connectDb() {
  if (!env.mongoUri) {
    logger.info('MONGO_URI not set - running without persistence (in-memory only, matches Phases 1-3 behavior).');
    connectionState = 'disabled';
    return;
  }

  connectionState = 'connecting';
  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 8000,
    });
    connectionState = 'connected';
    logger.info('Connected to MongoDB.');
  } catch (err) {
    connectionState = 'error';
    logger.error('MongoDB connection failed - continuing in in-memory-only mode:', err.message);
  }

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error:', err.message);
    connectionState = 'error';
  });
  mongoose.connection.on('disconnected', () => {
    if (connectionState === 'connected') {
      logger.error('MongoDB disconnected unexpectedly - persistence features will fail until it reconnects.');
      connectionState = 'error';
    }
  });
  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected.');
    connectionState = 'connected';
  });
}
