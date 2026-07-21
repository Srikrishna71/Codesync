export function decodeTokenExpiry(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function isTokenExpired(token) {
  const expiryMs = decodeTokenExpiry(token);
  if (expiryMs === null) return true; // malformed - treat as expired/invalid
  return Date.now() >= expiryMs;
}
