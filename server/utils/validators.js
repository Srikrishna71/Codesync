import AppError from './AppError.js';
import {
  MAX_CHAT_MESSAGE_LENGTH,
  MAX_INITIAL_CODE_LENGTH,
  MAX_STDIN_LENGTH,
  SUPPORTED_LANGUAGES,
  SUPPORTED_THEMES,
} from './constants.js';

const USERNAME_MAX_LENGTH = 24;
const ROOM_ID_PATTERN = /^[a-zA-Z0-9-]{6,40}$/;

export function validateUsername(username) {
  if (typeof username !== 'string' || username.trim().length === 0) {
    throw new AppError('Username cannot be empty.', 'INVALID_USERNAME');
  }
  if (username.trim().length > USERNAME_MAX_LENGTH) {
    throw new AppError(
      `Username cannot exceed ${USERNAME_MAX_LENGTH} characters.`,
      'INVALID_USERNAME'
    );
  }
  return username.trim();
}

export function validateRoomId(roomId) {
  if (typeof roomId !== 'string' || roomId.trim().length === 0) {
    throw new AppError('Room ID is required.', 'INVALID_ROOM_ID');
  }
  if (!ROOM_ID_PATTERN.test(roomId.trim())) {
    throw new AppError('Room ID is malformed.', 'INVALID_ROOM_ID');
  }
  return roomId.trim();
}

export function validateClientId(clientId) {
  if (typeof clientId !== 'string' || clientId.trim().length < 8 || clientId.trim().length > 100) {
    throw new AppError('Missing or invalid client identifier.', 'INVALID_CLIENT_ID');
  }
  return clientId.trim();
}

export function validateLanguage(language) {
  if (typeof language !== 'string' || !SUPPORTED_LANGUAGES.includes(language)) {
    throw new AppError(`Unsupported language "${language}".`, 'INVALID_LANGUAGE');
  }
  return language;
}

export function validateTheme(theme) {
  if (typeof theme !== 'string' || !SUPPORTED_THEMES.includes(theme)) {
    throw new AppError(`Unsupported theme "${theme}".`, 'INVALID_THEME');
  }
  return theme;
}

export function validateChatMessage(text) {
  if (typeof text !== 'string' || text.trim().length === 0) {
    throw new AppError('Message cannot be empty.', 'INVALID_MESSAGE');
  }
  const trimmed = text.trim();
  if (trimmed.length > MAX_CHAT_MESSAGE_LENGTH) {
    throw new AppError(
      `Message cannot exceed ${MAX_CHAT_MESSAGE_LENGTH} characters.`,
      'INVALID_MESSAGE'
    );
  }
  return trimmed;
}

export function validateInitialCode(code) {
  if (code === undefined || code === null) return undefined;
  if (typeof code !== 'string') {
    throw new AppError('Initial code must be a string.', 'INVALID_PAYLOAD');
  }
  if (code.length > MAX_INITIAL_CODE_LENGTH) {
    throw new AppError('Initial code is too large.', 'INVALID_PAYLOAD');
  }
  return code;
}

export function validateStdin(stdin) {
  if (stdin === undefined || stdin === null || stdin === '') return '';
  if (typeof stdin !== 'string') {
    throw new AppError('Stdin must be a string.', 'INVALID_PAYLOAD');
  }
  if (stdin.length > MAX_STDIN_LENGTH) {
    throw new AppError(`Stdin cannot exceed ${MAX_STDIN_LENGTH} characters.`, 'INVALID_PAYLOAD');
  }
  return stdin;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

export function validateEmail(email) {
  if (typeof email !== 'string' || !EMAIL_PATTERN.test(email.trim())) {
    throw new AppError('Enter a valid email address.', 'INVALID_EMAIL');
  }
  return email.trim().toLowerCase();
}

export function validatePassword(password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new AppError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, 'INVALID_PASSWORD');
  }
  return password;
}
