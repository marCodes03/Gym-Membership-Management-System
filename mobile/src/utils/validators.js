export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const PH_PHONE_REGEX = /^(09\d{9}|\+639\d{9})$/;
// UD-016: At least 8 chars, 1 lowercase, 1 uppercase, 1 special character
export const PASSWORD_POLICY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*[^A-Za-z0-9]).{8,72}$/;

export const PASSWORD_POLICY_MESSAGE =
  'Password must be at least 8 characters long and include at least 1 uppercase letter, 1 lowercase letter, and 1 special character.';

export function formatFullName({ first_name, middle_name, last_name } = {}) {
  return [first_name, middle_name, last_name]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(' ');
}

export function validateStructuredName({ first_name, middle_name, last_name }) {
  const errors = {};
  const first = (first_name || '').trim();
  const middle = (middle_name || '').trim();
  const last = (last_name || '').trim();

  if (first.length < 2 || first.length > 50) {
    errors.first_name = 'First name is required and must be between 2 and 50 characters.';
  }
  if (middle.length > 50) {
    errors.middle_name = 'Middle name cannot exceed 50 characters.';
  }
  if (last.length < 2 || last.length > 50) {
    errors.last_name = 'Last name is required and must be between 2 and 50 characters.';
  }
  return errors;
}

export function isValidEmail(email) {
  const cleaned = (email || '').trim().toLowerCase();
  return cleaned.length > 0 && cleaned.length <= 255 && EMAIL_REGEX.test(cleaned);
}

export function isValidPhPhone(phone) {
  const cleaned = (phone || '').replace(/[\s\-()]/g, '').trim();
  return PH_PHONE_REGEX.test(cleaned);
}

export function isValidPasswordPolicy(password) {
  return PASSWORD_POLICY_REGEX.test(password || '');
}

export function formatPHP(amount) {
  return `₱${Number(amount || 0).toLocaleString('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export { computeBirVatBreakdown } from './vatMath';

export function validatePlanForm({ name, duration_days, price, description } = {}) {
  const errors = {};
  const trimmedName = (name || '').trim();
  const parsedDays = Number(duration_days);
  const parsedPrice = Number(price);
  const trimmedDesc = (description || '').trim();

  if (trimmedName.length < 2 || trimmedName.length > 80) {
    errors.name = 'Plan name is required and must be between 2 and 80 characters.';
  }
  if (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650) {
    errors.duration_days = 'Duration must be a whole number of days between 1 and 3,650.';
  }
  if (!Number.isFinite(parsedPrice) || parsedPrice <= 0 || parsedPrice > 500000) {
    errors.price = 'Please enter a valid plan price greater than ₱0.00.';
  }
  if (trimmedDesc.length > 250) {
    errors.description = 'Plan description cannot exceed 250 characters.';
  }
  return errors;
}
