import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { registerRoomHandlers } from './roomHandlers.js';
import { registerChatHandlers } from './chatHandlers.js';
import { registerSettingsHandlers } from './settingsHandlers.js';
import { registerExecutionHandlers } from './executionHandlers.js';

export function initSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.clientOrigin,
      methods: ['GET', 'POST'],
    },
  });

  io.on('connection', (socket) => {
    logger.info(`Socket connected: ${socket.id}`);
    registerRoomHandlers(io, socket);
    registerChatHandlers(io, socket);
    registerSettingsHandlers(io, socket);
    registerExecutionHandlers(io, socket);
  });

  return io;
}
