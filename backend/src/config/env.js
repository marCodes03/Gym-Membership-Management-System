require('dotenv').config();

const NODE_ENV = process.env.NODE_ENV || 'development';
const PORT = parseInt(process.env.PORT || '4700', 10);
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5436/mad_max_membership';
const JWT_SECRET = process.env.JWT_SECRET || '';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const APP_BASE_URL = process.env.APP_BASE_URL || 'http://localhost:4701';

// Server-side Email SMTP config only (never exposed in UI or API responses per UD-024)
const SMTP_CONFIG = {
  host: (process.env.SMTP_HOST || '').trim(),
  port: parseInt(process.env.SMTP_PORT || '587', 10),
  user: (process.env.SMTP_USER || '').trim(),
  pass: (process.env.SMTP_PASS || '').trim(),
  fromName: (process.env.SMTP_FROM_NAME || 'Mad Max Gym').trim(),
  fromEmail: (process.env.SMTP_FROM_EMAIL || 'no-reply@madmaxgym.com').trim(),
};

if (!DATABASE_URL) {
  throw new Error('DATABASE_URL is required to start the server.');
}

if (!JWT_SECRET || (NODE_ENV === 'production' && JWT_SECRET.length < 24)) {
  throw new Error('A strong JWT_SECRET environment variable is required.');
}

module.exports = {
  NODE_ENV,
  IS_PROD: NODE_ENV === 'production',
  PORT,
  DATABASE_URL,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  APP_BASE_URL,
  SMTP_CONFIG,
};
