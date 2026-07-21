import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: process.env.PORT || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  nodeEnv: process.env.NODE_ENV || 'development',
  // How long an empty room is kept alive before being deleted, so a page
  // refresh (which briefly drops the room to 0 participants) doesn't wipe
  // out the shared code. Overridable for tests.
  roomEmptyTtlMs: Number(process.env.ROOM_EMPTY_TTL_MS) || 5 * 60 * 1000,

  // Judge0 code execution. Defaults to the public CE instance; set
  // JUDGE0_API_KEY/JUDGE0_API_HOST to use a RapidAPI-hosted instance instead.
  judge0BaseUrl: process.env.JUDGE0_BASE_URL || 'https://ce.judge0.com',
  judge0ApiKey: process.env.JUDGE0_API_KEY || null,
  judge0ApiHost: process.env.JUDGE0_API_HOST || null,
  executionTimeoutMs: Number(process.env.EXECUTION_TIMEOUT_MS) || 15_000,

  // MongoDB persistence. Optional - if unset, the app runs exactly as it did
  // in Phases 1-3 (in-memory only, nothing survives a restart). This is a
  // deliberate degrade-gracefully design: a misconfigured or unreachable
  // database should never take the whole app down, only its persistence.
  mongoUri: process.env.MONGO_URI || null,

  // Auth (JWT).
  jwtSecret: process.env.JWT_SECRET || 'dev-only-insecure-secret-change-me',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10,

  // How long a room with no active participants is kept in the database
  // before being purged (separate from roomEmptyTtlMs, which governs the
  // much shorter in-memory grace period for the live Socket.IO state).
  roomInactiveCleanupMs: Number(process.env.ROOM_INACTIVE_CLEANUP_MS) || 30 * 24 * 60 * 60 * 1000, // 30 days
};
