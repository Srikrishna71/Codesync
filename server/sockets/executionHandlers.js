import roomService from '../services/roomService.js';
import executionService from '../services/executionService.js';
import judge0Service from '../services/judge0Service.js';
import AppError from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { validateRoomId, validateStdin } from '../utils/validators.js';
import { JUDGE0_LANGUAGE_IDS, MAX_EXECUTION_SOURCE_LENGTH } from '../utils/constants.js';

function withErrorHandling(socket, handler) {
  return async (payload) => {
    try {
      await handler(payload);
    } catch (err) {
      if (err instanceof AppError) {
        socket.emit('error', { code: err.code, message: err.message });
      } else {
        logger.error('Unhandled execution error:', err);
        socket.emit('error', { code: 'INTERNAL_ERROR', message: 'Execution failed unexpectedly.' });
      }
    }
  };
}

export function registerExecutionHandlers(io, socket) {
  socket.on(
    'run-code',
    withErrorHandling(socket, async ({ roomId, stdin } = {}) => {
      const cleanRoomId = validateRoomId(roomId);
      if (socket.data.roomId !== cleanRoomId) {
        throw new AppError('You are not a member of this room.', 'NOT_IN_ROOM', 403);
      }
      const cleanStdin = validateStdin(stdin);

      const room = roomService.getRoom(cleanRoomId);
      if (!room) {
        throw new AppError('Room not found.', 'ROOM_NOT_FOUND', 404);
      }

      const languageId = JUDGE0_LANGUAGE_IDS[room.language];
      if (!languageId) {
        throw new AppError(`"${room.language}" cannot be executed.`, 'UNSUPPORTED_LANGUAGE');
      }
      if (!room.code || room.code.trim().length === 0) {
        throw new AppError('Editor is empty - nothing to run.', 'EMPTY_CODE');
      }
      if (room.code.length > MAX_EXECUTION_SOURCE_LENGTH) {
        throw new AppError('Source file is too large to execute.', 'SOURCE_TOO_LARGE');
      }

      // Checked-and-set synchronously (no await before this point), so two
      // run-code events for the same room can never both acquire the lock -
      // see executionService.tryStart.
      if (!executionService.tryStart(cleanRoomId, socket.data.username)) {
        throw new AppError('Code is already running in this room.', 'EXECUTION_IN_PROGRESS', 409);
      }

      io.to(cleanRoomId).emit('execution-started', {
        startedBy: socket.data.username,
        language: room.language,
      });
      logger.info(`Execution started in room ${cleanRoomId} by ${socket.data.username}`);

      try {
        const result = await judge0Service.execute({
          languageId,
          sourceCode: room.code,
          stdin: cleanStdin,
        });
        io.to(cleanRoomId).emit('execution-completed', result);
      } catch (err) {
        const message = err instanceof AppError ? err.message : 'Execution failed unexpectedly.';
        const code = err instanceof AppError ? err.code : 'INTERNAL_ERROR';
        io.to(cleanRoomId).emit('execution-failed', { code, message });
        logger.error(`Execution failed in room ${cleanRoomId}:`, message);
      } finally {
        executionService.finish(cleanRoomId);
      }
    })
  );
}
