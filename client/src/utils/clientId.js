const CLIENT_ID_KEY = 'codesync:clientId';

function generateId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `c-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/**
 * sessionStorage (not localStorage) is deliberate: it survives a refresh in
 * the same tab, but each tab/window gets its own id - so opening two tabs
 * to test multi-user collaboration behaves like two real users.
 */
export function getOrCreateClientId() {
  try {
    let id = sessionStorage.getItem(CLIENT_ID_KEY);
    if (!id) {
      id = generateId();
      sessionStorage.setItem(CLIENT_ID_KEY, id);
    }
    return id;
  } catch {
    return generateId();
  }
}
