const PREFIX = 'codesync:draft:';
const MIN_SAVE_INTERVAL_MS = 3000;

let lastSaveAt = 0;

/**
 * Throttled write - called on every local keystroke, but only actually
 * touches storage a few times a second at most.
 */
export function saveDraft(roomId, code) {
  if (!roomId) return;
  const now = Date.now();
  if (now - lastSaveAt < MIN_SAVE_INTERVAL_MS) return;
  lastSaveAt = now;
  try {
    localStorage.setItem(PREFIX + roomId, JSON.stringify({ code, savedAt: now }));
  } catch {
    // Storage unavailable/full - local draft is a nice-to-have, not critical.
  }
}

export function loadDraft(roomId) {
  if (!roomId) return null;
  try {
    const raw = localStorage.getItem(PREFIX + roomId);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearDraft(roomId) {
  if (!roomId) return;
  try {
    localStorage.removeItem(PREFIX + roomId);
  } catch {
    // no-op
  }
}
