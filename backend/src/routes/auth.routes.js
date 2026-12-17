const express = require('express');
const authController = require('../controllers/auth.controller');
const { requireAuth } = require('../middlewares/auth');
const { loginRateLimiter, otpRequestRateLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

router.get('/reference-options', authController.getReferenceOptions);
router.post('/login', loginRateLimiter, authController.login);
router.post('/register', otpRequestRateLimiter, authController.register);
router.post('/verify-registration-otp', authController.verifyRegistrationOtp);
router.post('/resend-otp', otpRequestRateLimiter, authController.resendOtp);
router.post('/forgot-password', otpRequestRateLimiter, authController.forgotPassword);
router.post('/reset-password', authController.resetPassword);
router.get('/me', requireAuth, authController.getMe);

module.exports = router;
