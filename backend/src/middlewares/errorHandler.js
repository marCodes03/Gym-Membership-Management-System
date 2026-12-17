class AppError extends Error {
  constructor(message, statusCode = 400, code = 'BAD_REQUEST', details = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function sendSuccess(res, data, statusCode = 200, pagination = null) {
  const payload = { success: true, data };
  if (pagination) {
    payload.pagination = pagination;
  }
  return res.status(statusCode).json(payload);
}

function notFoundHandler(req, res) {
  return res.status(404).json({
    success: false,
    error: {
      message: `The requested resource '${req.originalUrl}' was not found.`,
      code: 'NOT_FOUND',
    },
  });
}

function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    const body = {
      success: false,
      error: {
        message: err.message,
        code: err.code,
      },
    };
    if (err.details) body.error.details = err.details;
    return res.status(err.statusCode).json(body);
  }

  // PostgreSQL error mapping (humanized messages, zero raw SQL or HTTP codes in text)
  if (err && err.code) {
    if (err.code === '23505') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'A record with this unique value already exists.',
          code: 'DUPLICATE_RECORD',
        },
      });
    }
    if (err.code === '23503') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Referenced record does not exist or is invalid.',
          code: 'FOREIGN_KEY_VIOLATION',
        },
      });
    }
    if (err.code === '22P02') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid identifier or value format provided.',
          code: 'INVALID_FORMAT',
        },
      });
    }
  }

  console.error('[Unhandled Server Error]', err);
  return res.status(500).json({
    success: false,
    error: {
      message: 'An unexpected server error occurred. Please try again shortly.',
      code: 'INTERNAL_SERVER_ERROR',
    },
  });
}

module.exports = {
  AppError,
  sendSuccess,
  notFoundHandler,
  errorHandler,
};
