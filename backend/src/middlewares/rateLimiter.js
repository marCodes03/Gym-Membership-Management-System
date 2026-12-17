const rateLimit = require('express-rate-limit');

const loginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    return res.status(429).json({
      success: false,
      error: {
        message: 'Too many failed login attempts from this IP address. Please wait 15 minutes before trying again.',
        code: 'RATE_LIMIT_EXCEEDED',
      },
    });
  },
});

const otpRequestRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    return res.status(429).json({
      success: false,
      error: {
        message: 'Too many verification code requests from this IP address. Please wait a few minutes before trying again.',
        code: 'OTP_RATE_LIMIT_EXCEEDED',
      },
    });
  },
});

module.exports = {
  loginRateLimiter,
  otpRequestRateLimiter,
};
