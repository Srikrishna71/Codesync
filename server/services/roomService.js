import { v4 as uuidv4 } from 'uuid';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { MAX_CHAT_HISTORY } from '../utils/constants.js';

/**
 * @typedef {Object} Participant
 * @property {string} socketId   current live socket for this participant
 * @property {string} username
 * @property {string} clientId   stable id persisted client-side (survives refresh/reconnect)
 *
 * @typedef {Object} ChatMessage
 * @property {string} id
 * @property {'user'|'system'} type
 * @property {string} [username]
 * @property {string} text
 * @property {number} timestamp
 *
 * @typedef {Object} Room
 * @property {string} id
 * @property {string} code
 * @property {string} language
 * @property {string} theme
 * @property {string|null} ownerClientId
 * @property {string|null} ownerUserId    set only if the creator was authenticated
 * @property {string|null} ownerUsername
 * @property {Map<string, Participant>} participants  keyed by socketId
 * @property {ChatMessage[]} messages
 * @property {number} createdAt
 */

/** @type {Map<string, Room>} */
const rooms = new Map();

/** @type {Map<string, NodeJS.Timeout>} roomId -> pending deletion timer */
const deletionTimers = new Map();

const DEFAULT_LANGUAGE = 'javascript';
const DEFAULT_THEME = 'dark';
const DEFAULT_CODE = '// Start coding together...\n';

function scheduleDeletion(roomId) {
  clearScheduledDeletion(roomId);
  const timer = setTimeout(() => {
    const room = rooms.get(roomId);
    if (room && room.participants.size === 0) {
      rooms.delete(roomId);
      deletionTimers.delete(roomId);
      logger.info(`Room ${roomId} deleted after empty timeout`);
    }
  }, env.roomEmptyTtlMs);

  timer.unref?.();
  deletionTimers.set(roomId, timer);
}

function clearScheduledDeletion(roomId) {
  const timer = deletionTimers.get(roomId);
  if (timer) {
    clearTimeout(timer);
    deletionTimers.delete(roomId);
  }
}

function createRoom(initialCode, { language, theme } = {}) {
  const roomId = uuidv4().slice(0, 8);
  const room = {
    id: roomId,
    code: initialCode && initialCode.trim().length > 0 ? initialCode : DEFAULT_CODE,
    language: language ?? DEFAULT_LANGUAGE,
    theme: theme ?? DEFAULT_THEME,
    ownerClientId: null,
    ownerUserId: null,
    ownerUsername: null,
    participants: new Map(),
    messages: [],
    createdAt: Date.now(),
  };
  rooms.set(roomId, room);
  return room;
}

function setOwnerUser(roomId, userId, username) {
  const room = getRoom(roomId);
  if (room) {
    room.ownerUserId = userId;
    room.ownerUsername = username;
  }
}

/**
 * Recreates an in-memory room from a persisted snapshot - used when a
 * join-room request comes in for a roomId that isn't currently in memory
 * (e.g. the server restarted) but does exist in the database. Participants
 * always start empty here; the caller's addParticipant call that follows is
 * what actually seats the joiner. This is the mechanism behind "rooms
 * survive server restarts."
 */
function hydrateRoom(roomId, snapshot) {
  const room = {
    id: roomId,
    code: snapshot.code ?? DEFAULT_CODE,
    language: snapshot.language ?? DEFAULT_LANGUAGE,
    theme: snapshot.theme ?? DEFAULT_THEME,
    ownerClientId: null,
    ownerUserId: null,
    ownerUsername: null,
    participants: new Map(),
    messages: [],
    createdAt: Date.now(),
  };
  rooms.set(roomId, room);
  return room;
}

function getRoom(roomId) {
  return rooms.get(roomId);
}

function roomExists(roomId) {
  return rooms.has(roomId);
}

function isUsernameTaken(room, username, excludeClientId) {
  const normalized = username.toLowerCase();
  return Array.from(room.participants.values()).some(
    (p) => p.clientId !== excludeClientId && p.username.toLowerCase() === normalized
  );
}

/**
 * Adds (or reconnects) a participant. If this clientId already holds a stale
 * entry under a different socketId - e.g. a refresh where the old socket
 * hasn't disconnected yet - that stale entry is replaced rather than treated
 * as a separate user, so refreshing never trips the duplicate-username check
 * or produces a phantom participant.
 *
 * Ownership: the first participant to join an empty room becomes the owner.
 * This covers both the original creator and, if a room was ever fully
 * vacated and later rejoined within its grace period, whoever comes back
 * first - deliberately simple, no separate transfer bookkeeping needed.
 */
function addParticipant(roomId, socketId, username, clientId) {
  const room = getRoom(roomId);
  if (!room) {
    throw new AppError(`Room "${roomId}" does not exist.`, 'ROOM_NOT_FOUND', 404);
  }

  for (const [existingSocketId, participant] of room.participants.entries()) {
    if (participant.clientId === clientId && existingSocketId !== socketId) {
      room.participants.delete(existingSocketId);
    }
  }

  if (isUsernameTaken(room, username, clientId)) {
    throw new AppError(
      `Username "${username}" is already taken in this room.`,
      'DUPLICATE_USERNAME'
    );
  }

  if (room.participants.size === 0) {
    room.ownerClientId = clientId;
  }

  room.participants.set(socketId, { socketId, username, clientId });
  clearScheduledDeletion(roomId);
  return room;
}

/**
 * Removes a participant. If the room becomes empty it is NOT deleted
 * immediately - it's kept alive for env.roomEmptyTtlMs so a brief refresh
 * or network blip doesn't wipe out the shared code. addParticipant cancels
 * this timer if someone (re)joins in time.
 */
function removeParticipant(roomId, socketId) {
  const room = getRoom(roomId);
  if (!room) return null;

  room.participants.delete(socketId);

  if (room.participants.size === 0) {
    scheduleDeletion(roomId);
  }
  return room;
}

function updateCode(roomId, code) {
  const room = getRoom(roomId);
  if (!room) {
    throw new AppError(`Room "${roomId}" does not exist.`, 'ROOM_NOT_FOUND', 404);
  }
  room.code = code;
  return room;
}

function setLanguage(roomId, language) {
  const room = getRoom(roomId);
  if (!room) {
    throw new AppError(`Room "${roomId}" does not exist.`, 'ROOM_NOT_FOUND', 404);
  }
  room.language = language;
  return room;
}

function setTheme(roomId, theme) {
  const room = getRoom(roomId);
  if (!room) {
    throw new AppError(`Room "${roomId}" does not exist.`, 'ROOM_NOT_FOUND', 404);
  }
  room.theme = theme;
  return room;
}

function addMessage(roomId, message) {
  const room = getRoom(roomId);
  if (!room) {
    throw new AppError(`Room "${roomId}" does not exist.`, 'ROOM_NOT_FOUND', 404);
  }
  room.messages.push(message);
  if (room.messages.length > MAX_CHAT_HISTORY) {
    room.messages.splice(0, room.messages.length - MAX_CHAT_HISTORY);
  }
  return message;
}

function getMessages(roomId) {
  const room = getRoom(roomId);
  return room ? room.messages : [];
}

/** Strips internal fields (clientId) before anything goes out over the wire. */
function serializeParticipant(room, participant) {
  return {
    socketId: participant.socketId,
    username: participant.username,
    isOwner: participant.clientId === room.ownerClientId,
  };
}

function getParticipants(roomId) {
  const room = getRoom(roomId);
  if (!room) return [];
  return Array.from(room.participants.values()).map((p) => serializeParticipant(room, p));
}

function getRoomCount() {
  return rooms.size;
}

export default {
  createRoom,
  getRoom,
  roomExists,
  addParticipant,
  removeParticipant,
  updateCode,
  setLanguage,
  setTheme,
  setOwnerUser,
  hydrateRoom,
  addMessage,
  getMessages,
  getParticipants,
  getRoomCount,
};
