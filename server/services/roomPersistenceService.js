import Room from '../models/Room.js';
import { isDbConnected } from '../config/db.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';

// Lightweight per-room debounce so a snapshot isn't written to Mongo on
// every single keystroke - only at most once per PERSIST_MIN_INTERVAL_MS,
// plus always on less-frequent events (language/theme change, room becoming
// empty). This is a snapshot for restart-recovery and dashboard display,
// not the live source of truth - that remains the in-memory roomService
// during normal operation.
const PERSIST_MIN_INTERVAL_MS = 4000;
const lastPersistedAt = new Map();

function shouldPersist(roomId) {
  const last = lastPersistedAt.get(roomId) ?? 0;
  if (Date.now() - last < PERSIST_MIN_INTERVAL_MS) return false;
  lastPersistedAt.set(roomId, Date.now());
  return true;
}

/**
 * Upserts a snapshot of the given in-memory room. Fire-and-forget from
 * callers' perspective - never throws, just logs, so a database hiccup
 * can't disrupt the live collaboration session.
 */
async function upsertSnapshot(room, { force = false, ownerUserId, ownerUsername } = {}) {
  if (!isDbConnected()) return;
  if (!force && !shouldPersist(room.id)) return;

  try {
    const setFields = {
      code: room.code,
      language: room.language,
      theme: room.theme,
      participants: Array.from(room.participants.values()).map((p) => p.username),
      lastActivityAt: new Date(),
    };
    if (ownerUserId) {
      setFields.ownerUserId = ownerUserId;
      setFields.ownerUsername = ownerUsername;
    }
    await Room.findOneAndUpdate({ roomId: room.id }, { $set: setFields }, { upsert: true });
  } catch (err) {
    logger.error(`Failed to persist snapshot for room ${room.id}:`, err.message);
  }
}

/**
 * Loads a previously-persisted snapshot for a room that no longer exists in
 * memory (e.g. after a server restart). Returns null if there's no
 * database, no snapshot, or the lookup fails - all treated the same way by
 * callers: "nothing to hydrate from, proceed as ROOM_NOT_FOUND."
 */
async function loadSnapshot(roomId) {
  if (!isDbConnected()) return null;
  try {
    const doc = await Room.findOne({ roomId });
    if (!doc) return null;
    return { code: doc.code, language: doc.language, theme: doc.theme };
  } catch (err) {
    logger.error(`Failed to load snapshot for room ${roomId}:`, err.message);
    return null;
  }
}

/** Adds language/still-active info to a user's recent-rooms list for the dashboard. */
async function enrichRecentRooms(recentRooms) {
  if (!isDbConnected() || !recentRooms || recentRooms.length === 0) {
    return (recentRooms ?? []).map((r) => ({ ...(r.toObject?.() ?? r), language: null, stillActive: false }));
  }
  const ids = recentRooms.map((r) => r.roomId);
  const docs = await Room.find({ roomId: { $in: ids } }, 'roomId language lastActivityAt');
  const byId = new Map(docs.map((d) => [d.roomId, d]));
  return recentRooms.map((r) => ({
    roomId: r.roomId,
    lastOpened: r.lastOpened,
    language: byId.get(r.roomId)?.language ?? null,
    stillActive: byId.has(r.roomId),
  }));
}

/** Deletes rooms that have had no activity for env.roomInactiveCleanupMs. Feature 2's cleanup requirement. */
async function cleanupInactiveRooms() {
  if (!isDbConnected()) return;
  const cutoff = new Date(Date.now() - env.roomInactiveCleanupMs);
  try {
    const result = await Room.deleteMany({ lastActivityAt: { $lt: cutoff } });
    if (result.deletedCount > 0) {
      logger.info(`Cleaned up ${result.deletedCount} inactive room(s) from the database.`);
    }
  } catch (err) {
    logger.error('Database room cleanup failed:', err.message);
  }
}

export default { upsertSnapshot, loadSnapshot, enrichRecentRooms, cleanupInactiveRooms };
