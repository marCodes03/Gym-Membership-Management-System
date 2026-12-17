import React, { useMemo, useState } from 'react';
import MobileSheet from '../common/MobileSheet';
import SvgIcon from '../common/SvgIcon';
import { useNotifications } from '../../context/NotificationContext';
import { formatRelativeTime, getNotificationCtaLabel } from '../../utils/formatters';

const FILTER_PILLS = [
  { key: 'ALL', label: 'All' },
  { key: 'UNREAD', label: 'Unread' },
  { key: 'NEW_REGISTRATION_OR_REQUEST', label: 'New Registration & Plan Request' },
  { key: 'SUBSCRIPTION_EXPIRY_ALERT', label: 'Expiring Soon & Expired Membership' },
  { key: 'ATTENDANCE_ALERT', label: 'QR Attendance & Denied Entry Alert' },
  { key: 'STAFF_ACTION_AUDIT', label: 'Front-Desk Staff Action' },
];

export default function MobileNotificationSheet({ open, onClose, onNavigate }) {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useNotifications();
  const [filter, setFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (filter === 'ALL') return notifications;
    if (filter === 'UNREAD') return notifications.filter((n) => !n.is_read);
    if (filter === 'NEW_REGISTRATION_OR_REQUEST') {
      return notifications.filter((n) =>
        ['NEW_REGISTRATION_OR_REQUEST', 'NEW_PLAN_REQUEST'].includes(n.type_code)
      );
    }
    return notifications.filter((n) => n.type_code === filter);
  }, [notifications, filter]);

  const resolveMobileTab = (route = '') => {
    const clean = route.replace(/^\//, '').split('/')[0];
    if (['dashboard', 'members', 'attendance', 'plans'].includes(clean)) return clean;
    return 'more';
  };

  const handleOpen = async (item) => {
    if (!item.is_read) await markAsRead(item.id);
    if (item.action_route && onNavigate) {
      onNavigate(resolveMobileTab(item.action_route));
      onClose();
    }
  };

  return (
    <MobileSheet
      open={open}
      title="Notification Center"
      subtitle={`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'}`}
      onClose={onClose}
      footer={
        <button
          type="button"
          disabled={unreadCount === 0}
          onClick={markAllAsRead}
          className="px-4 py-2.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-50"
        >
          Mark All as Read
        </button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {FILTER_PILLS.map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setFilter(pill.key)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold ${
                filter === pill.key
                  ? 'bg-obsidian text-white'
                  : 'bg-white border border-gray-200 text-gunmetal'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        {loading && notifications.length === 0 ? (
          <div className="space-y-3">
            <div className="h-20 rounded-xl skeleton-shimmer" />
            <div className="h-20 rounded-xl skeleton-shimmer" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-xl p-8 text-center">
            <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center">
              <SvgIcon name="bell" size={18} />
            </div>
            <p className="text-sm font-bold text-obsidian">All caught up</p>
            <p className="text-xs text-gray-500 mt-1">No notifications match this filter.</p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-xl border ${
                  item.is_read ? 'bg-white border-gray-200' : 'bg-blue-50/70 border-blue-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-gray-100 text-gunmetal">
                    {item.type_description}
                  </span>
                  <span className="text-[11px] font-mono-num text-gray-500">
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>
                <p className="text-xs font-bold text-obsidian mt-2">{item.title}</p>
                <p className="text-xs text-gray-600 mt-1">{item.message}</p>
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => handleOpen(item)}
                    className="text-xs font-semibold text-royal"
                  >
                    {getNotificationCtaLabel(item.type_code)} →
                  </button>
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => markAsRead(item.id)}
                      className="text-[11px] font-semibold text-gray-500"
                    >
                      Mark Read
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </MobileSheet>
  );
}
