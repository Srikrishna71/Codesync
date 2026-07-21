/**
 * Application-level error with a machine-readable code so clients
 * (both HTTP and socket) can react without parsing message strings.
 */
class AppError extends Error {
  constructor(message, code = 'INTERNAL_ERROR', statusCode = 400) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.statusCode = statusCode;
    Error.captureStackTrace(this, this.constructor);
  }
}

export default AppError;
