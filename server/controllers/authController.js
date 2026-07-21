import { hashPassword, comparePassword } from '../utils/passwordHash.js';
import { signToken } from '../utils/jwt.js';
import userService from '../services/userService.js';
import AppError from '../utils/AppError.js';
import { validateEmail, validatePassword, validateUsername } from '../utils/validators.js';

export async function register(req, res, next) {
  try {
    const username = validateUsername(req.body?.username);
    const email = validateEmail(req.body?.email);
    const password = validatePassword(req.body?.password);

    const passwordHash = await hashPassword(password);
    const user = await userService.createUser({ username, email, passwordHash });
    const token = signToken({ sub: user.id, username: user.username });

    res.status(201).json({ token, user });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const email = validateEmail(req.body?.email);
    const password = req.body?.password;
    if (typeof password !== 'string' || password.length === 0) {
      throw new AppError('Password is required.', 'INVALID_CREDENTIALS', 400);
    }

    const storedUser = await userService.findByEmailWithHash(email);
    // Deliberately identical error for "no such user" and "wrong password" -
    // distinguishing them lets an attacker enumerate registered emails.
    if (!storedUser) {
      throw new AppError('Invalid email or password.', 'INVALID_CREDENTIALS', 401);
    }

    const isMatch = await comparePassword(password, storedUser.passwordHash);
    if (!isMatch) {
      throw new AppError('Invalid email or password.', 'INVALID_CREDENTIALS', 401);
    }

    const userId = storedUser._id ?? storedUser.id;
    await userService.setLastLogin(userId);
    const user = userService.toPublicUser(storedUser);
    const token = signToken({ sub: user.id, username: user.username });

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res, next) {
  try {
    const user = await userService.findPublicById(req.user.id);
    if (!user) {
      throw new AppError('User not found.', 'USER_NOT_FOUND', 404);
    }
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export async function updatePreferences(req, res, next) {
  try {
    const { language, theme } = req.body ?? {};
    await userService.updatePreferences(req.user.id, { language, theme });
    const user = await userService.findPublicById(req.user.id);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

export function logout(req, res) {
  // Stateless JWT - there's nothing to invalidate server-side. The client
  // just discards its stored token. This endpoint exists for a consistent
  // API surface and as a hook point if a token-blocklist is ever added.
  res.status(204).end();
}
