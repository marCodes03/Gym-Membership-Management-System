const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { AppError } = require('../middlewares/errorHandler');
const { sendOtpEmail } = require('./email.service');

const OTP_EXPIRY_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_OTP_ATTEMPTS = 5;

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

async function createAndSendOtp(client, { userId, email, firstName, purposeCode, enforceCooldown = false }) {
  if (enforceCooldown) {
    const { rows: recentRows } = await client.query(
      `SELECT created_at
       FROM otp_verifications
       WHERE user_id = $1 AND purpose_code = $2
       ORDER BY created_at DESC
       LIMIT 1`,
      [userId, purposeCode]
    );
    if (recentRows[0]) {
      const elapsedSec = Math.floor((Date.now() - new Date(recentRows[0].created_at).getTime()) / 1000);
      if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const waitSec = RESEND_COOLDOWN_SECONDS - elapsedSec;
        throw new AppError(
          `Please wait ${waitSec} seconds before requesting another verification code.`,
          429,
          'OTP_RESEND_COOLDOWN',
          { retry_after_seconds: waitSec }
        );
      }
    }
  }

  // Invalidate any prior unused OTPs for this user and purpose
  await client.query(
    `UPDATE otp_verifications
     SET consumed_at = NOW()
     WHERE user_id = $1 AND purpose_code = $2 AND consumed_at IS NULL`,
    [userId, purposeCode]
  );

  const otpCode = generateSixDigitOtp();
  const otpHash = await bcrypt.hash(otpCode, 10);

  await client.query(
    `INSERT INTO otp_verifications (user_id, email, purpose_code, otp_hash, attempts, max_attempts, expires_at)
     VALUES ($1, $2, $3, $4, 0, $5, NOW() + INTERVAL '10 minutes')`,
    [userId, email, purposeCode, otpHash, MAX_OTP_ATTEMPTS]
  );

  const delivery = await sendOtpEmail({
    to: email,
    firstName,
    otpCode,
    purposeCode,
  });

  return {
    expires_in_seconds: OTP_EXPIRY_MINUTES * 60,
    resend_cooldown_seconds: RESEND_COOLDOWN_SECONDS,
    sent_via_smtp: delivery.sentViaSmtp,
    dev_otp_preview: delivery.devOtpPreview,
  };
}

async function verifyAndConsumeOtp(client, { userId, purposeCode, otpCode }) {
  const cleaned = typeof otpCode === 'string' ? otpCode.trim() : '';
  if (!/^\d{6}$/.test(cleaned)) {
    throw new AppError('Please enter the complete 6-digit verification code.', 400, 'INVALID_OTP_FORMAT');
  }

  const { rows } = await client.query(
    `SELECT id, otp_hash, attempts, max_attempts, expires_at, consumed_at
     FROM otp_verifications
     WHERE user_id = $1 AND purpose_code = $2 AND consumed_at IS NULL
     ORDER BY created_at DESC
     LIMIT 1
     FOR UPDATE`,
    [userId, purposeCode]
  );

  const record = rows[0];
  if (!record) {
    throw new AppError(
      'No active verification code was found. Please click Resend Code to request a new 6-digit code.',
      400,
      'OTP_NOT_FOUND'
    );
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    await client.query('UPDATE otp_verifications SET consumed_at = NOW() WHERE id = $1', [record.id]);
    throw new AppError(
      'This verification code has expired (10-minute limit). Please click Resend Code to receive a new code.',
      400,
      'OTP_EXPIRED'
    );
  }

  if (record.attempts >= record.max_attempts) {
    await client.query('UPDATE otp_verifications SET consumed_at = NOW() WHERE id = $1', [record.id]);
    throw new AppError(
      'Maximum verification attempts reached for this code. Please click Resend Code to generate a new 6-digit code.',
      429,
      'OTP_MAX_ATTEMPTS'
    );
  }

  const matches = await bcrypt.compare(cleaned, record.otp_hash);
  if (!matches) {
    const nextAttempts = record.attempts + 1;
    const remaining = Math.max(0, record.max_attempts - nextAttempts);
    await client.query(
      `UPDATE otp_verifications
       SET attempts = $1, consumed_at = CASE WHEN $1 >= max_attempts THEN NOW() ELSE NULL END
       WHERE id = $2`,
      [nextAttempts, record.id]
    );
    if (remaining === 0) {
      throw new AppError(
        'Maximum verification attempts reached for this code. Please click Resend Code to generate a new 6-digit code.',
        429,
        'OTP_MAX_ATTEMPTS'
      );
    }
    throw new AppError(
      `Invalid 6-digit verification code. You have ${remaining} attempt(s) remaining.`,
      400,
      'INVALID_OTP'
    );
  }

  await client.query('UPDATE otp_verifications SET consumed_at = NOW() WHERE id = $1', [record.id]);
  return true;
}

module.exports = {
  createAndSendOtp,
  verifyAndConsumeOtp,
};
