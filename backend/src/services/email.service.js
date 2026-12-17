const nodemailer = require('nodemailer');
const { SMTP_CONFIG, APP_BASE_URL, IS_PROD } = require('../config/env');

let cachedTransporter = null;

function getTransporter() {
  if (!SMTP_CONFIG.host || !SMTP_CONFIG.user || !SMTP_CONFIG.pass) {
    return null;
  }
  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host: SMTP_CONFIG.host,
      port: SMTP_CONFIG.port,
      secure: SMTP_CONFIG.port === 465,
      auth: {
        user: SMTP_CONFIG.user,
        pass: SMTP_CONFIG.pass,
      },
    });
  }
  return cachedTransporter;
}

function buildOtpEmailHtml({ firstName, otpCode, purposeCode }) {
  const isReset = purposeCode === 'PASSWORD_RESET';
  const title = isReset ? 'Reset Your Password' : 'Verify Your Email Address';
  const bodyText = isReset
    ? 'You requested to reset your password. Use the following 6-digit One-Time Password (OTP) to verify your request and set a new password:'
    : 'Welcome to Mad Max Gym! Use the following 6-digit One-Time Password (OTP) to verify your email address and activate your member account:';
  const spacedOtp = String(otpCode).split('').join(' ');
  const logoUrl = `${APP_BASE_URL.replace(/\/$/, '')}/assets/mad-max-logo.svg`;

  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:32px 16px;background-color:#F8FAFC;font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#111827;">
  <div style="max-width:520px;margin:0 auto;background-color:#FFFFFF;border:1px solid #E5E7EB;border-radius:12px;padding:36px 32px;box-shadow:0 1px 3px rgba(11,13,17,0.05);">
    <div style="text-align:center;margin-bottom:28px;">
      <img src="${logoUrl}" alt="Mad Max Gym" style="height:54px;width:auto;display:inline-block;" />
    </div>
    <h1 style="margin:0 0 16px 0;font-size:22px;font-weight:700;color:#0B0D11;">${title}</h1>
    <p style="margin:0 0 12px 0;font-size:14px;line-height:1.6;color:#374151;">Hello ${firstName || 'Athlete'},</p>
    <p style="margin:0 0 24px 0;font-size:14px;line-height:1.6;color:#374151;">${bodyText}</p>
    <div style="text-align:center;margin:28px 0;">
      <div style="display:inline-block;background-color:#F1F5F9;border:1px dashed #CBD5E1;border-radius:8px;padding:16px 32px;">
        <span style="font-family:'JetBrains Mono','Roboto Mono','Courier New',monospace;font-size:28px;font-weight:800;letter-spacing:0.35em;color:#2563EB;">${spacedOtp}</span>
      </div>
    </div>
    <p style="margin:24px 0 28px 0;font-size:13px;line-height:1.6;color:#64748B;">
      This code will expire in 10 minutes. If you did not make this request, you can safely ignore this email.
    </p>
    <hr style="border:none;border-top:1px solid #F1F5F9;margin:0 0 16px 0;" />
    <p style="margin:0;text-align:center;font-size:12px;color:#94A3B8;">Mad Max Gym Transactional Mailer</p>
  </div>
</body>
</html>`;
}

async function sendOtpEmail({ to, firstName, otpCode, purposeCode }) {
  const isReset = purposeCode === 'PASSWORD_RESET';
  const subject = isReset
    ? 'Mad Max Gym - Password Reset Verification Code'
    : 'Mad Max Gym - Email Verification Code';
  const html = buildOtpEmailHtml({ firstName, otpCode, purposeCode });
  const text = `Hello ${firstName || 'Athlete'},\n\nYour Mad Max Gym 6-digit verification code is: ${otpCode}\nThis code expires in 10 minutes.\n\nMad Max Gym Transactional Mailer`;

  const transporter = getTransporter();
  if (!transporter) {
    console.log('=======================================================');
    console.log(`[SMTP Dev Fallback] To: ${to}`);
    console.log(`[SMTP Dev Fallback] Subject: ${subject}`);
    console.log(`[SMTP Dev Fallback] 6-Digit OTP Code: ${otpCode}`);
    console.log('=======================================================');
    return {
      sentViaSmtp: false,
      devOtpPreview: IS_PROD ? undefined : otpCode,
    };
  }

  await transporter.sendMail({
    from: `"${SMTP_CONFIG.fromName}" <${SMTP_CONFIG.fromEmail}>`,
    to,
    subject,
    text,
    html,
  });

  return {
    sentViaSmtp: true,
    devOtpPreview: undefined,
  };
}

module.exports = {
  buildOtpEmailHtml,
  sendOtpEmail,
};
