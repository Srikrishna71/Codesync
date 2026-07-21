import { v4 as uuidv4 } from 'uuid';
import roomService from '../services/roomService.js';
import AppError from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { validateChatMessage, validateRoomId } from '../utils/validators.js';

function withErrorHandling(socket, handler) {
  return async (payload) => {
    try {
      await handler(payload);
    } catch (err) {
      if (err instanceof AppError) {
        socket.emit('error', { code: err.code, message: err.message });
      } else {
        logger.error('Unhandled chat error:', err);
        socket.emit('error', { code: 'INTERNAL_ERROR', message: 'Could not send message.' });
      }
    }
  };
}

export function registerChatHandlers(io, socket) {
  socket.on(
    'send-message',
    withErrorHandling(socket, ({ roomId, text } = {}) => {
      const cleanRoomId = validateRoomId(roomId);
      const cleanText = validateChatMessage(text);

      if (socket.data.roomId !== cleanRoomId) {
        throw new AppError('You are not a member of this room.', 'NOT_IN_ROOM', 403);
      }

      const message = {
        id: uuidv4(),
        type: 'user',
        username: socket.data.username,
        text: cleanText,
        timestamp: Date.now(),
      };
      roomService.addMessage(cleanRoomId, message);

      // Unlike code-change, chat intentionally echoes to the sender too -
      // they need to see their own message appear in the thread.
      io.to(cleanRoomId).emit('new-message', message);
    })
  );
}
