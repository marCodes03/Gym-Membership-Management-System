import React from 'react';
import SvgIcon from './SvgIcon';

export default function NotificationBell({ unreadCount = 0, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Open Notifications"
      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1 rounded-lg text-white hover:bg-white/10 transition-colors"
    >
      <SvgIcon name="bell" size={19} />
      {unreadCount > 0 && (
        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono-num bg-royal text-white leading-none">
          {unreadCount}
        </span>
      )}
    </button>
  );
}
