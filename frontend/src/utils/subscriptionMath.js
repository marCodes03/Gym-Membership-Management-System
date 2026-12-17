/**
 * Shared Subscription Date & Countdown Calculator (Asia/Manila aware).
 * Mirrors backend/src/utils/subscriptionMath.js & mobile/src/utils/subscriptionMath.js.
 */

export function toIsoDate(input) {
  if (!input) return null;
  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input)) {
    return input;
  }
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  // Format in Asia/Manila (UTC+8) so timestamps never drift by 1 day near midnight
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;
  return `${year}-${month}-${day}`;
}

export function addDays(isoDateStr, days) {
  const [y, m, d] = isoDateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + Number(days));
  return dt.toISOString().slice(0, 10);
}

export function diffDays(laterIso, earlierIso) {
  const [y1, m1, d1] = laterIso.split('-').map(Number);
  const [y2, m2, d2] = earlierIso.split('-').map(Number);
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc1 - utc2) / 86400000);
}

export function formatShortDate(isoStr) {
  if (!isoStr) return '—';
  const iso = toIsoDate(isoStr);
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' });
}

export function calculateStackedValidity({ currentActiveSubscription, durationDays, referenceDate }) {
  const today = toIsoDate(referenceDate || new Date());
  const days = Math.max(1, parseInt(durationDays, 10) || 1);

  const currentEnd = currentActiveSubscription?.end_date
    ? toIsoDate(currentActiveSubscription.end_date)
    : null;

  const isStacked = Boolean(
    currentActiveSubscription &&
      currentActiveSubscription.status_code === 'ACTIVE' &&
      currentEnd &&
      currentEnd >= today
  );

  const startDate = isStacked ? addDays(currentEnd, 1) : today;
  const endDate = addDays(startDate, days - 1);
  const totalDaysFromToday = Math.max(1, diffDays(endDate, today) + 1);

  return {
    isStacked,
    startDate,
    endDate,
    totalDaysFromToday,
  };
}

export function calculateUnfreezeExtension({ frozenAt, currentEndDate, referenceDate }) {
  const today = toIsoDate(referenceDate || new Date());
  const frozenDate = toIsoDate(frozenAt || today);
  const elapsedFrozenDays = Math.max(1, diffDays(today, frozenDate));
  const prevEnd = toIsoDate(currentEndDate || today);
  const newExtendedEndDate = addDays(prevEnd, elapsedFrozenDays);

  return {
    elapsedFrozenDays,
    previousEndDate: prevEnd,
    newExtendedEndDate,
  };
}

export function getSubscriptionDisplayStatus(subscription, referenceDate) {
  if (!subscription) {
    return {
      code: 'NO_PLAN',
      variant: 'inactive',
      label: 'No Active Plan',
      daysRemaining: 0,
    };
  }

  const today = toIsoDate(referenceDate || new Date());
  const status = subscription.status_code;

  if (status === 'PENDING') {
    return {
      code: 'PENDING',
      variant: 'pending',
      label: 'Pending Approval',
      daysRemaining: 0,
    };
  }

  if (status === 'FROZEN') {
    const endDate = toIsoDate(subscription.end_date);
    const savedDays = endDate
      ? Math.max(0, diffDays(endDate, toIsoDate(subscription.frozen_at || today)) + 1)
      : 0;
    return {
      code: 'FROZEN',
      variant: 'frozen',
      label: 'Frozen',
      daysRemaining: savedDays,
    };
  }

  if (status === 'CANCELLED') {
    return {
      code: 'CANCELLED',
      variant: 'cancelled',
      label: 'Cancelled',
      daysRemaining: 0,
    };
  }

  const endDate = toIsoDate(subscription.end_date);
  const remaining = endDate ? diffDays(endDate, today) + 1 : 0;

  if (status === 'EXPIRED' || remaining <= 0) {
    return {
      code: 'EXPIRED',
      variant: 'expired',
      label: 'Expired',
      daysRemaining: 0,
    };
  }

  if (remaining <= 3) {
    return {
      code: 'EXPIRING_SOON',
      variant: 'pending',
      label: 'Expiring Soon',
      daysRemaining: remaining,
    };
  }

  return {
    code: 'ACTIVE',
    variant: 'active',
    label: 'Active',
    daysRemaining: remaining,
  };
}
