import { verifyToken } from '../utils/jwt.js';
import AppError from '../utils/AppError.js';

export function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return next(new AppError('Authentication required.', 'UNAUTHENTICATED', 401));
  }

  const token = header.slice('Bearer '.length);
  try {
    const payload = verifyToken(token); // throws AppError(TOKEN_EXPIRED | INVALID_TOKEN) on failure
    req.user = { id: payload.sub, username: payload.username };
    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Like requireAuth, but never rejects the request - just attaches req.user
 * if a valid token is present, and silently leaves it undefined otherwise.
 * Used for endpoints/sockets that work anonymously but enrich behavior for
 * logged-in users (e.g. tagging room ownership) without requiring login.
 */
export function optionalAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return next();

  const token = header.slice('Bearer '.length);
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.sub, username: payload.username };
  } catch {
    // Invalid/expired token on an optional-auth route: proceed as anonymous
    // rather than blocking the request.
  }
  next();
}
