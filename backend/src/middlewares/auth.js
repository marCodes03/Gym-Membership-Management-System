const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/env');
const { query } = require('../config/db');
const { AppError } = require('./errorHandler');
const { formatFullName } = require('../utils/validators');

async function requireAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw new AppError('Please sign in to access this resource.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Please sign in to access this resource.', 401, 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = jwt.verify(token, JWT_SECRET);
    } catch (_err) {
      throw new AppError('Your session has expired. Please sign in again.', 401, 'TOKEN_EXPIRED');
    }

    const { rows } = await query(
      `SELECT u.id, u.first_name, u.middle_name, u.last_name, u.email,
              u.role_code, r.description AS role_description,
              u.is_email_verified, u.is_active, u.last_login_at
       FROM users u
       JOIN roles r ON r.code = u.role_code
       WHERE u.id = $1`,
      [decoded.sub]
    );

    const user = rows[0];
    if (!user) {
      throw new AppError('Your session is no longer valid. Please sign in again.', 401, 'USER_NOT_FOUND');
    }
    if (!user.is_active) {
      throw new AppError('This account has been deactivated. Please contact the gym owner or administrator.', 403, 'ACCOUNT_DEACTIVATED');
    }
    if (!user.is_email_verified) {
      throw new AppError('Your email address is not yet verified. Please complete email verification.', 403, 'EMAIL_NOT_VERIFIED');
    }

    req.user = {
      ...user,
      full_name: formatFullName(user),
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

function requireRole(...args) {
  let allowedRoles = args;
  let customMessage = null;
  if (Array.isArray(args[0])) {
    allowedRoles = args[0];
    customMessage = typeof args[1] === 'string' ? args[1] : null;
  }
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Please sign in to access this resource.', 401, 'UNAUTHORIZED'));
    }
    if (!allowedRoles.includes(req.user.role_code)) {
      return next(
        new AppError(
          customMessage ||
            `Your role (${req.user.role_description}) does not have permission to perform this action.`,
          403,
          'FORBIDDEN'
        )
      );
    }
    return next();
  };
}

module.exports = {
  requireAuth,
  requireRole,
};
