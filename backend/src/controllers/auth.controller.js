const { sendSuccess } = require('../middlewares/errorHandler');
const authService = require('../services/auth.service');

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body || {});
    return sendSuccess(res, result, 200);
  } catch (err) {
    return next(err);
  }
}

async function register(req, res, next) {
  try {
    const result = await authService.registerPublicMember(req.body || {});
    return sendSuccess(res, result, 201);
  } catch (err) {
    return next(err);
  }
}

async function verifyRegistrationOtp(req, res, next) {
  try {
    const result = await authService.verifyRegistrationOtp(req.body || {});
    return sendSuccess(res, result, 200);
  } catch (err) {
    return next(err);
  }
}

async function resendOtp(req, res, next) {
  try {
    const result = await authService.resendOtp(req.body || {});
    return sendSuccess(res, result, 200);
  } catch (err) {
    return next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const result = await authService.requestForgotPasswordOtp(req.body || {});
    return sendSuccess(res, result, 200);
  } catch (err) {
    return next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const result = await authService.resetPasswordWithOtp(req.body || {});
    return sendSuccess(res, result, 200);
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const user = await authService.getUserWithMemberProfile(null, req.user.id);
    return sendSuccess(res, { user }, 200);
  } catch (err) {
    return next(err);
  }
}

async function getReferenceOptions(_req, res, next) {
  try {
    const data = await authService.getReferenceOptions();
    return sendSuccess(res, data, 200);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  login,
  register,
  verifyRegistrationOtp,
  resendOtp,
  forgotPassword,
  resetPassword,
  getMe,
  getReferenceOptions,
};
