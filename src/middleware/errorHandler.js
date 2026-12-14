/**
 * Operational application error carrying an HTTP status code and optional details.
 */
export class AppError extends Error {
  /**
   * @param {string} message
   * @param {number} [statusCode=500]
   * @param {Array<{field?: string, message: string}>} [details]
   */
  constructor(message, statusCode = 500, details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Catch-all middleware for unmatched routes (404).
 */
export function notFoundHandler(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

/**
 * Extracts a friendly conflict message from MySQL ER_DUP_ENTRY errors.
 */
function formatDuplicateError(err) {
  const msg = err.sqlMessage || '';
  if (msg.includes('uq_students_email') || msg.includes('email')) {
    return 'A student with this email already exists.';
  }
  if (msg.includes('uq_students_roll_number') || msg.includes('roll_number')) {
    return 'A student with this roll_number already exists.';
  }
  return 'A record with this unique value already exists.';
}

/**
 * Centralized Express error-handling middleware (4 arguments required by Express).
 */
export function errorHandler(err, _req, res, _next) {
  // Handle malformed JSON payloads sent by clients
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Malformed JSON request body.',
      },
    });
  }

  // Handle expected operational errors (validation, 404, 409, etc.)
  if (err instanceof AppError) {
    const payload = {
      success: false,
      error: {
        message: err.message,
      },
    };
    if (err.details) {
      payload.error.details = err.details;
    }
    return res.status(err.statusCode).json(payload);
  }

  // Handle MySQL duplicate unique key violations
  if (err && err.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      success: false,
      error: {
        message: formatDuplicateError(err),
      },
    });
  }

  // Handle MySQL check constraint errors
  if (err && err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Input violates a database constraint.',
      },
    });
  }

  // Log unexpected internal errors for diagnostics without leaking internals
  console.error('[Server Error]', err);

  return res.status(500).json({
    success: false,
    error: {
      message:
        process.env.NODE_ENV === 'production'
          ? 'Internal server error.'
          : err.message || 'Internal server error.',
    },
  });
}
