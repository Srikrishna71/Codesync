import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import AppError from './AppError.js';

export function signToken(payload) {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

/**
 * Verifies a token and returns its payload, or throws an AppError with a
 * code the client can distinguish (TOKEN_EXPIRED vs INVALID_TOKEN) - the
 * frontend treats these differently (expired -> silent re-login prompt,
 * invalid -> hard logout + clear stored token, since it's malformed/tampered
 * and retry-on-refresh won't help).
 */
export function verifyToken(token) {
  try {
    return jwt.verify(token, env.jwtSecret);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Your session has expired. Please log in again.', 'TOKEN_EXPIRED', 401);
    }
    throw new AppError('Invalid authentication token.', 'INVALID_TOKEN', 401);
  }
}
