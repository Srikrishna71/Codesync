import { v4 as uuidv4 } from 'uuid';
import roomService from '../services/roomService.js';
import userService from '../services/userService.js';
import roomPersistenceService from '../services/roomPersistenceService.js';
import AppError from '../utils/AppError.js';
import { logger } from '../utils/logger.js';
import { verifyToken } from '../utils/jwt.js';
import {
  validateClientId,
  validateInitialCode,
  validateLanguage,
  validateRoomId,
  validateTheme,
  validateUsername,
} from '../utils/validators.js';
import { broadcastParticipants } from './broadcast.js';

/**
 * Auth is entirely optional over sockets: an anonymous participant works
 * exactly as it always has (Phases 1-3, unchanged). If a client happens to
 * be logged in, it may include its JWT on create-room/join-room; a valid
 * token just tags the room with an owner and records the visit for that
 * user's dashboard. An invalid/expired/missing token silently falls back to
 * anonymous rather than rejecting the request - this is a convenience
 * layer, not an access-control boundary.
 */
function decodeOptionalToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const payload = verifyToken(token);
    return { id: payload.sub, username: payload.username };
  } catch {
    return null;
  }
}

/**
 * Wraps a socket handler so thrown AppErrors are converted into an
 * 'error' emit instead of crashing the connection.
 */
function withErrorHandling(socket, handler) {
  return async (payload, ack) => {
    try {
      await handler(payload, ack);
    } catch (err) {
      if (err instanceof AppError) {
        socket.emit('error', { code: err.code, message: err.message });
      } else {
        logger.error('Unhandled socket error:', err);
        socket.emit('error', {
          code: 'INTERNAL_ERROR',
          message: 'Something went wrong. Please try again.',
        });
      }
    }
  };
}

function systemMessage(io, roomId, text) {
  const message = {
    id: uuidv4(),
    type: 'system',
    text,
    timestamp: Date.now(),
  };
  roomService.addMessage(roomId, message);
  io.to(roomId).emit('new-message', message);
  return message;
}

function roomSnapshot(room) {
  return {
    roomId: room.id,
    code: room.code,
    language: room.language,
    theme: room.theme,
    participants: roomService.getParticipants(room.id),
    messages: roomService.getMessages(room.id),
  };
}

export function registerRoomHandlers(io, socket) {
  socket.on(
    'create-room',
    withErrorHandling(socket, ({ username, clientId, initialCode, token, language, theme } = {}) => {
      const cleanUsername = validateUsername(username);
      const cleanClientId = validateClientId(clientId);
      const cleanInitialCode = validateInitialCode(initialCode);
      const cleanLanguage = language ? validateLanguage(language) : undefined;
      const cleanTheme = theme ? validateTheme(theme) : undefined;
      const user = decodeOptionalToken(token);

      const room = roomService.createRoom(cleanInitialCode, { language: cleanLanguage, theme: cleanTheme });
      roomService.addParticipant(room.id, socket.id, cleanUsername, cleanClientId);

      socket.join(room.id);
      socket.data.roomId = room.id;
      socket.data.username = cleanUsername;
      socket.data.clientId = cleanClientId;
      socket.data.userId = user?.id ?? null;

      if (user) {
        roomService.setOwnerUser(room.id, user.id, user.username);
        userService.recordRoomVisit(user.id, room.id).catch((err) =>
          logger.error('Failed to record room visit:', err.message)
        );
      }
      roomPersistenceService.upsertSnapshot(room, {
        force: true,
        ownerUserId: user?.id,
        ownerUsername: user?.username,
      });

      socket.emit('room-created', roomSnapshot(room));

      logger.info(`Room created: ${room.id} by ${cleanUsername}`);
    })
  );

  socket.on(
    'join-room',
    withErrorHandling(socket, async ({ roomId, username, clientId, token } = {}) => {
      const cleanRoomId = validateRoomId(roomId);
      const cleanUsername = validateUsername(username);
      const cleanClientId = validateClientId(clientId);
      const user = decodeOptionalToken(token);

      if (!roomService.roomExists(cleanRoomId)) {
        // Not in memory - could just not exist, or could be a room that
        // existed before a server restart. Check the database before
        // giving up; this is what lets rooms survive a restart.
        const snapshot = await roomPersistenceService.loadSnapshot(cleanRoomId);
        if (!snapshot) {
          throw new AppError(`Room "${cleanRoomId}" does not exist.`, 'ROOM_NOT_FOUND', 404);
        }
        roomService.hydrateRoom(cleanRoomId, snapshot);
        logger.info(`Room ${cleanRoomId} hydrated from persisted snapshot`);
      }

      const wasAlreadyInRoom = Array.from(
        roomService.getRoom(cleanRoomId).participants.values()
      ).some((p) => p.clientId === cleanClientId);

      const room = roomService.addParticipant(cleanRoomId, socket.id, cleanUsername, cleanClientId);

      socket.join(cleanRoomId);
      socket.data.roomId = cleanRoomId;
      socket.data.username = cleanUsername;
      socket.data.clientId = cleanClientId;
      socket.data.userId = user?.id ?? null;

      if (user) {
        userService.recordRoomVisit(user.id, cleanRoomId).catch((err) =>
          logger.error('Failed to record room visit:', err.message)
        );
      }
      roomPersistenceService.upsertSnapshot(room, { force: true });

      socket.emit('room-joined', roomSnapshot(room));

      // Only announce/log a fresh join, not a reconnect of an existing
      // participant (refresh or network blip) - that would misleadingly
      // read as "user joined" when they never really left.
      if (!wasAlreadyInRoom) {
        socket.to(cleanRoomId).emit('user-joined', { username: cleanUsername });
        systemMessage(io, cleanRoomId, `${cleanUsername} joined the room`);
      }
      broadcastParticipants(io, cleanRoomId);

      logger.info(`${cleanUsername} joined room ${cleanRoomId}`);
    })
  );

  socket.on(
    'code-change',
    withErrorHandling(socket, ({ roomId, code } = {}) => {
      const cleanRoomId = validateRoomId(roomId);

      if (socket.data.roomId !== cleanRoomId) {
        throw new AppError('You are not a member of this room.', 'NOT_IN_ROOM', 403);
      }
      if (typeof code !== 'string') {
        throw new AppError('Code payload must be a string.', 'INVALID_PAYLOAD');
      }

      roomService.updateCode(cleanRoomId, code);
      roomPersistenceService.upsertSnapshot(roomService.getRoom(cleanRoomId));
      // Broadcast only to other sockets in the room - the sender already has
      // this exact content, so echoing it back would be redundant and is
      // exactly the kind of feedback loop we want to avoid.
      socket.to(cleanRoomId).emit('code-updated', { code });
    })
  );

  socket.on(
    'leave-room',
    withErrorHandling(socket, () => {
      handleLeave(io, socket, { explicit: true });
    })
  );

  socket.on('disconnect', () => {
    handleLeave(io, socket, { explicit: false });
  });
}

function handleLeave(io, socket, { explicit }) {
  const { roomId, username } = socket.data;
  if (!roomId) return;

  const room = roomService.getRoom(roomId);
  const stillHoldsThisSocket = room?.participants.has(socket.id);

  socket.leave(roomId);
  socket.data.roomId = undefined;
  socket.data.username = undefined;
  socket.data.clientId = undefined;

  if (!stillHoldsThisSocket) {
    // This socket's slot was already replaced by a reconnect under the same
    // clientId (addParticipant handles that swap). Nothing to clean up or
    // announce - the participant never really left.
    return;
  }

  roomService.removeParticipant(roomId, socket.id);
  roomPersistenceService.upsertSnapshot(room, { force: true });
  socket.to(roomId).emit('user-left', { username });
  systemMessage(io, roomId, `${username} left the room`);
  broadcastParticipants(io, roomId);

  logger.info(`${username} ${explicit ? 'left' : 'disconnected from'} room ${roomId}`);
}
