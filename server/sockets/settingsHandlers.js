import roomService from '../services/roomService.js';
import roomPersistenceService from '../services/roomPersistenceService.js';
import AppError from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { validateLanguage, validateRoomId, validateTheme } from '../utils/validators.js';

function withErrorHandling(socket, handler) {
  return async (payload) => {
    try {
      await handler(payload);
    } catch (err) {
      if (err instanceof AppError) {
        socket.emit('error', { code: err.code, message: err.message });
      } else {
        logger.error('Unhandled settings error:', err);
        socket.emit('error', { code: 'INTERNAL_ERROR', message: 'Could not update room settings.' });
      }
    }
  };
}

export function registerSettingsHandlers(io, socket) {
  socket.on(
    'change-language',
    withErrorHandling(socket, ({ roomId, language } = {}) => {
      const cleanRoomId = validateRoomId(roomId);
      const cleanLanguage = validateLanguage(language);

      if (socket.data.roomId !== cleanRoomId) {
        throw new AppError('You are not a member of this room.', 'NOT_IN_ROOM', 403);
      }

      roomService.setLanguage(cleanRoomId, cleanLanguage);
      roomPersistenceService.upsertSnapshot(roomService.getRoom(cleanRoomId), { force: true });
      // Sender applies the change optimistically on their end; only the
      // rest of the room needs the broadcast (same no-echo pattern as code).
      socket.to(cleanRoomId).emit('language-changed', {
        language: cleanLanguage,
        changedBy: socket.data.username,
      });

      logger.info(`Language changed to ${cleanLanguage} in room ${cleanRoomId}`);
    })
  );

  socket.on(
    'change-theme',
    withErrorHandling(socket, ({ roomId, theme } = {}) => {
      const cleanRoomId = validateRoomId(roomId);
      const cleanTheme = validateTheme(theme);

      if (socket.data.roomId !== cleanRoomId) {
        throw new AppError('You are not a member of this room.', 'NOT_IN_ROOM', 403);
      }

      roomService.setTheme(cleanRoomId, cleanTheme);
      roomPersistenceService.upsertSnapshot(roomService.getRoom(cleanRoomId), { force: true });
      socket.to(cleanRoomId).emit('theme-changed', {
        theme: cleanTheme,
        changedBy: socket.data.username,
      });
    })
  );
}
