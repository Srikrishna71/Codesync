import User from '../models/User.js';
import { isDbConnected } from '../config/db.js';
import AppError from '../utils/AppError.js';

const MAX_RECENT_ROOMS = 10;

// In-memory fallback store, used when MongoDB isn't configured/reachable -
// so registration/login still work in dev without a database, matching the
// "degrade gracefully, never hard-require an external service" pattern
// already established for Judge0 in Phase 3. Nothing here survives a
// restart; only the Mongo-backed path does.
const memoryUsersById = new Map();
const memoryUsersByEmail = new Map(); // email -> id
const memoryUsersByUsername = new Map(); // lowercase username -> id
let memoryIdCounter = 1;

function toPublicUser(user) {
  return {
    id: String(user._id ?? user.id),
    username: user.username,
    email: user.email,
    preferences: user.preferences ?? { language: 'javascript', theme: 'dark' },
    lastRoomId: user.lastRoomId ?? null,
    recentRooms: user.recentRooms ?? [],
  };
}

async function createUser({ username, email, passwordHash }) {
  if (isDbConnected()) {
    const existing = await User.findOne({ $or: [{ email }, { username }] });
    if (existing) {
      throw new AppError(
        existing.email === email ? 'Email already registered.' : 'Username already taken.',
        'USER_EXISTS',
        409
      );
    }
    const user = await User.create({ username, email, passwordHash });
    return toPublicUser(user);
  }

  if (memoryUsersByEmail.has(email)) {
    throw new AppError('Email already registered.', 'USER_EXISTS', 409);
  }
  if (memoryUsersByUsername.has(username.toLowerCase())) {
    throw new AppError('Username already taken.', 'USER_EXISTS', 409);
  }

  const id = String(memoryIdCounter++);
  const user = {
    id,
    username,
    email,
    passwordHash,
    preferences: { language: 'javascript', theme: 'dark' },
    lastRoomId: null,
    recentRooms: [],
  };
  memoryUsersById.set(id, user);
  memoryUsersByEmail.set(email, id);
  memoryUsersByUsername.set(username.toLowerCase(), id);
  return toPublicUser(user);
}

/** Returns the raw stored user (includes passwordHash) for login comparison. */
async function findByEmailWithHash(email) {
  if (isDbConnected()) {
    return User.findOne({ email });
  }
  const id = memoryUsersByEmail.get(email);
  return id ? memoryUsersById.get(id) : null;
}

async function findPublicById(id) {
  if (isDbConnected()) {
    const user = await User.findById(id);
    return user ? toPublicUser(user) : null;
  }
  const user = memoryUsersById.get(id);
  return user ? toPublicUser(user) : null;
}

async function updatePreferences(id, { language, theme }) {
  if (isDbConnected()) {
    const update = {};
    if (language) update['preferences.language'] = language;
    if (theme) update['preferences.theme'] = theme;
    if (Object.keys(update).length > 0) {
      await User.findByIdAndUpdate(id, { $set: update });
    }
    return;
  }
  const user = memoryUsersById.get(id);
  if (user) {
    if (language) user.preferences.language = language;
    if (theme) user.preferences.theme = theme;
  }
}

async function recordRoomVisit(id, roomId) {
  if (isDbConnected()) {
    await User.findByIdAndUpdate(id, {
      $set: { lastRoomId: roomId },
      $pull: { recentRooms: { roomId } },
    });
    await User.findByIdAndUpdate(id, {
      $push: {
        recentRooms: { $each: [{ roomId, lastOpened: new Date() }], $position: 0, $slice: MAX_RECENT_ROOMS },
      },
    });
    return;
  }
  const user = memoryUsersById.get(id);
  if (user) {
    user.lastRoomId = roomId;
    user.recentRooms = [
      { roomId, lastOpened: new Date() },
      ...user.recentRooms.filter((r) => r.roomId !== roomId),
    ].slice(0, MAX_RECENT_ROOMS);
  }
}

async function setLastLogin(id) {
  if (isDbConnected()) {
    await User.findByIdAndUpdate(id, { $set: { lastLogin: new Date() } });
  }
  // Not tracked in the in-memory fallback - not needed for correctness there.
}

export default {
  createUser,
  findByEmailWithHash,
  findPublicById,
  updatePreferences,
  recordRoomVisit,
  setLastLogin,
  toPublicUser,
};
