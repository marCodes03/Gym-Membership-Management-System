const { AppError } = require('../middlewares/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PH_PHONE_REGEX = /^(09\d{9}|\+639\d{9})$/;
// UD-016: At least 8 chars, 1 lowercase, 1 uppercase, 1 special character
const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,72}$/;

const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character.';

function formatFullName({ first_name, middle_name, last_name }) {
  return [first_name, middle_name, last_name]
    .map((part) => (part || '').trim())
    .filter(Boolean)
    .join(' ');
}

function validateStructuredName({ first_name, middle_name, last_name }) {
  const first = typeof first_name === 'string' ? first_name.trim() : '';
  const middle = typeof middle_name === 'string' ? middle_name.trim() : '';
  const last = typeof last_name === 'string' ? last_name.trim() : '';

  if (first.length < 2 || first.length > 50) {
    throw new AppError('First name is required and must be between 2 and 50 characters.', 400, 'INVALID_FIRST_NAME');
  }
  if (middle.length > 50) {
    throw new AppError('Middle name cannot exceed 50 characters.', 400, 'INVALID_MIDDLE_NAME');
  }
  if (last.length < 2 || last.length > 50) {
    throw new AppError('Last name is required and must be between 2 and 50 characters.', 400, 'INVALID_LAST_NAME');
  }

  return {
    first_name: first,
    middle_name: middle || null,
    last_name: last,
  };
}

function validateEmail(email, required = true) {
  const cleaned = typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!cleaned) {
    if (required) {
      throw new AppError('Please enter a valid email address (e.g., athlete@madmaxgym.com).', 400, 'INVALID_EMAIL');
    }
    return null;
  }
  if (cleaned.length > 255 || !EMAIL_REGEX.test(cleaned)) {
    throw new AppError('Please enter a valid email address (e.g., athlete@madmaxgym.com).', 400, 'INVALID_EMAIL');
  }
  return cleaned;
}

function normalizePhPhone(phone) {
  const cleaned = typeof phone === 'string' ? phone.replace(/[\s\-()]/g, '').trim() : '';
  if (!PH_PHONE_REGEX.test(cleaned)) {
    throw new AppError('Please enter a valid 11-digit mobile number (e.g., 09171234567).', 400, 'INVALID_PHONE');
  }
  return cleaned.startsWith('+63') ? `0${cleaned.slice(3)}` : cleaned;
}

function validatePasswordPolicy(password) {
  const raw = typeof password === 'string' ? password : '';
  if (!PASSWORD_POLICY_REGEX.test(raw)) {
    throw new AppError(PASSWORD_POLICY_MESSAGE, 400, 'WEAK_PASSWORD');
  }
  return raw;
}

function validateBirthDate(birthDate) {
  if (!birthDate) return null;
  const parsed = new Date(birthDate);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppError('Please enter a valid birth date (member must be at least 12 years old).', 400, 'INVALID_BIRTH_DATE');
  }
  const today = new Date();
  const minAllowed = new Date(today.getFullYear() - 12, today.getMonth(), today.getDate());
  if (parsed > minAllowed) {
    throw new AppError('Please enter a valid birth date (member must be at least 12 years old).', 400, 'INVALID_BIRTH_DATE');
  }
  return parsed.toISOString().slice(0, 10);
}

const { computeBirVatBreakdown } = require('./vatMath');

function validatePlanInput({ name, duration_days, price, description, is_active } = {}) {
  const trimmedName = typeof name === 'string' ? name.trim() : '';
  if (trimmedName.length < 2 || trimmedName.length > 80) {
    throw new AppError(
      'Plan name is required and must be between 2 and 80 characters.',
      400,
      'INVALID_PLAN_NAME'
    );
  }

  const parsedDays = Number(duration_days);
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
    throw new AppError(
      'Duration must be a whole number of days between 1 and 3,650.',
      400,
      'INVALID_DURATION_DAYS'
    );
  }

  const parsedPrice = Number(price);
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 500000) {
    throw new AppError(
      'Please enter a valid plan price greater than ₱0.00.',
      400,
      'INVALID_PLAN_PRICE'
    );
  }

  const trimmedDesc = typeof description === 'string' ? description.trim() : '';
  if (trimmedDesc.length > 250) {
    throw new AppError(
      'Plan description cannot exceed 250 characters.',
      400,
      'INVALID_PLAN_DESCRIPTION'
    );
  }

  return {
    name: trimmedName,
    duration_days: parsedDays,
    price: Math.round(parsedPrice * 100) / 100,
    description: trimmedDesc || null,
    is_active: is_active === undefined ? true : Boolean(is_active),
  };
}

function parsePagination(queryObj = {}) {
  const page = Math.max(1, parseInt(queryObj.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(queryObj.limit, 10) || 25));
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

function buildPaginationMeta({ page, limit, total }) {
  const safeTotal = Number(total || 0);
  const totalPages = Math.max(1, Math.ceil(safeTotal / limit));
  return {
    page,
    limit,
    total: safeTotal,
    totalPages,
    hasMore: page < totalPages,
  };
}

function buildManilaPeriodClause(columnName, period = 'today') {
  if (period === 'today') {
    return `(${columnName} AT TIME ZONE 'Asia/Manila')::date = (NOW() AT TIME ZONE 'Asia/Manila')::date`;
  }
  if (period === '7d') {
    return `${columnName} >= NOW() - INTERVAL '7 days'`;
  }
  if (period === 'month') {
    return `DATE_TRUNC('month', ${columnName} AT TIME ZONE 'Asia/Manila') = DATE_TRUNC('month', NOW() AT TIME ZONE 'Asia/Manila')`;
  }
  return 'TRUE';
}

function formatPHP(amount) {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function validateGymProfileInput(payload = {}) {
  const gymName = typeof payload.gym_name === 'string' ? payload.gym_name.trim() : '';
  const contactPhone = typeof payload.contact_phone === 'string' ? payload.contact_phone.trim() : '';
  const address = typeof payload.address === 'string' ? payload.address.trim() : '';
  const operatingHours =
    typeof payload.operating_hours === 'string' ? payload.operating_hours.trim() : '';
  const expiringSoonDays = Number(payload.expiring_soon_days);

  if (gymName.length < 2 || gymName.length > 100) {
    throw new AppError(
      'Gym name is required and must be between 2 and 100 characters.',
      400,
      'INVALID_GYM_NAME'
    );
  }
  const phoneDigits = contactPhone.replace(/[\s\-()]/g, '');
  if (contactPhone.length < 7 || contactPhone.length > 15 || !/^\+?\d{7,15}$/.test(phoneDigits)) {
    throw new AppError('Please enter a valid gym contact phone number.', 400, 'INVALID_PHONE');
  }
  if (address.length < 5 || address.length > 200) {
    throw new AppError(
      'Gym address must be between 5 and 200 characters.',
      400,
      'INVALID_ADDRESS'
    );
  }
  if (!Number.isInteger(expiringSoonDays) || expiringSoonDays < 1 || expiringSoonDays > 14) {
    throw new AppError(
      'Expiring soon alert threshold must be between 1 and 14 days.',
      400,
      'INVALID_THRESHOLD'
    );
  }

  return { gymName, contactPhone, address, operatingHours, expiringSoonDays };
}

module.exports = {
  EMAIL_REGEX,
  PH_PHONE_REGEX,
  PASSWORD_POLICY_REGEX,
  PASSWORD_POLICY_MESSAGE,
  formatFullName,
  formatPHP,
  validateStructuredName,
  validateEmail,
  normalizePhPhone,
  validatePasswordPolicy,
  validateBirthDate,
  validatePlanInput,
  validateGymProfileInput,
  computeBirVatBreakdown,
  parsePagination,
  buildPaginationMeta,
  buildManilaPeriodClause,
};
