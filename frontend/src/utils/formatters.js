/**
 * Shared portable date, time, relative-time, and status style formatters.
 * Reusable identically between frontend/ (Web) and mobile/ (Ionic React).
 */

export function formatManilaDateTime(iso, { timeStyle = 'medium' } = {}) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-PH', {
    timeZone: 'Asia/Manila',
    dateStyle: 'medium',
    timeStyle,
  });
}

export function formatRelativeTime(iso) {
  if (!iso) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} mins ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} hrs ago`;
  return new Date(iso).toLocaleDateString('en-PH', {
    timeZone: 'Asia/Manila',
    month: 'short',
    day: 'numeric',
  });
}

export function getAttendanceStatusVariant(statusCode) {
  if (statusCode === 'GRANTED') return 'active';
  if (statusCode === 'DENIED_FROZEN') return 'frozen';
  if (statusCode === 'DENIED_PENDING') return 'pending';
  return 'expired';
}

export function getAttendanceBannerTone(result) {
  if (!result) return 'bg-gray-50 border-gray-200 text-obsidian';
  if (result.cooldown_active) return 'bg-amber-50 border-amber-300 text-amber-900';
  if (result.status_code === 'GRANTED') return 'bg-emerald-50 border-emerald-300 text-emerald-900';
  if (result.status_code === 'DENIED_FROZEN' || result.status_code === 'DENIED_PENDING') {
    return 'bg-amber-50 border-amber-300 text-amber-900';
  }
  return 'bg-red-50 border-red-300 text-red-900';
}

export function getNotificationCtaLabel(typeCode) {
  if (typeCode === 'NEW_REGISTRATION_OR_REQUEST' || typeCode === 'NEW_PLAN_REQUEST') {
    return 'Review & Approve Request';
  }
  if (typeCode === 'SUBSCRIPTION_EXPIRY_ALERT') {
    return 'Renew Member';
  }
  if (typeCode === 'ATTENDANCE_ALERT') {
    return 'View Attendance Log';
  }
  return 'View Activity';
}
