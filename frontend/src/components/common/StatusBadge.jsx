import React from 'react';

const VARIANTS = {
  active: {
    pill: 'bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
    defaultLabel: 'Active',
  },
  inactive: {
    pill: 'bg-gray-100 text-gunmetal',
    dot: 'bg-gray-400',
    defaultLabel: 'Inactive',
  },
  deactivated: {
    pill: 'bg-red-50 text-red-700',
    dot: 'bg-red-500',
    defaultLabel: 'Inactive',
  },
  pending: {
    pill: 'bg-amber-50 text-amber-800',
    dot: 'bg-amber-500',
    defaultLabel: 'Pending Approval',
  },
  frozen: {
    pill: 'bg-blue-50 text-royal-dark',
    dot: 'bg-royal',
    defaultLabel: 'Frozen',
  },
  expired: {
    pill: 'bg-red-50 text-red-700',
    dot: 'bg-red-500',
    defaultLabel: 'Expired',
  },
  cancelled: {
    pill: 'bg-gray-100 text-gunmetal',
    dot: 'bg-gray-400',
    defaultLabel: 'Cancelled',
  },
};

export default function StatusBadge({ variant = 'active', label }) {
  const style = VARIANTS[variant] || VARIANTS.inactive;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs font-semibold rounded-full ${style.pill}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${style.dot}`} />
      {label || style.defaultLabel}
    </span>
  );
}
