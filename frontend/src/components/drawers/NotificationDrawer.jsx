import React, { useMemo, useState } from 'react';
import Drawer from '../common/Drawer';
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

export default function NotificationDrawer({ open, onClose, onNavigate }) {
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead } = useNotifications();
  const [activeFilter, setActiveFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (activeFilter === 'ALL') return notifications;
    if (activeFilter === 'UNREAD') return notifications.filter((n) => !n.is_read);
    if (activeFilter === 'NEW_REGISTRATION_OR_REQUEST') {
      return notifications.filter((n) =>
        ['NEW_REGISTRATION_OR_REQUEST', 'NEW_PLAN_REQUEST'].includes(n.type_code)
      );
    }
    return notifications.filter((n) => n.type_code === activeFilter);
  }, [notifications, activeFilter]);

  const handleOpenNotification = async (item) => {
    if (!item.is_read) {
      await markAsRead(item.id);
    }
    if (item.action_route && onNavigate) {
      const targetScreen = item.action_route.replace(/^\//, '');
      onNavigate(targetScreen);
      onClose();
    }
  };

  return (
    <Drawer
      open={open}
      title="Notification Center"
      subtitle={`${unreadCount} unread alert${unreadCount === 1 ? '' : 's'} across gym operations`}
      onClose={onClose}
      footer={
        <div className="w-full flex items-center justify-end gap-2">
          <button
            type="button"
            disabled={unreadCount === 0}
            onClick={markAllAsRead}
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white btn-tactile-royal disabled:opacity-50"
          >
            Mark All as Read
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Category Filter Pills (US-DASH-01) */}
        <div className="flex flex-wrap gap-1.5">
          {FILTER_PILLS.map((pill) => {
            const selected = activeFilter === pill.key;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => setActiveFilter(pill.key)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                  selected
                    ? 'bg-obsidian text-white'
                    : 'bg-gray-100 text-gunmetal hover:bg-gray-200'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {/* Notifications List */}
        {loading && notifications.length === 0 ? (
          <div className="space-y-3">
            <div className="h-20 rounded-xl skeleton-shimmer" />
            <div className="h-20 rounded-xl skeleton-shimmer" />
            <div className="h-20 rounded-xl skeleton-shimmer" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-11 h-11 mx-auto mb-3 rounded-full bg-gray-100 text-gray-500 flex items-center justify-center">
              <SvgIcon name="bell" size={20} />
            </div>
            <p className="text-sm font-bold text-obsidian">All caught up</p>
            <p className="text-xs text-gray-500 mt-1">
              No notifications match this filter right now.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-xl border transition-colors ${
                  item.is_read
                    ? 'bg-white border-gray-200'
                    : 'bg-blue-50/50 border-blue-200'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {!item.is_read && (
                      <span className="w-2 h-2 rounded-full bg-royal shrink-0" />
                    )}
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-gray-100 text-gunmetal">
                      {item.type_description}
                    </span>
                  </div>
                  <span className="text-[11px] font-mono-num text-gray-500 shrink-0">
                    {formatRelativeTime(item.created_at)}
                  </span>
                </div>

                <p className="text-xs font-bold text-obsidian mt-2">{item.title}</p>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">{item.message}</p>

                <div className="mt-3 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleOpenNotification(item)}
                    className="text-xs font-semibold text-royal hover:text-royal-dark"
                  >
                    {getNotificationCtaLabel(item.type_code)} →
                  </button>
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => markAsRead(item.id)}
                      className="text-[11px] font-semibold text-gray-500 hover:text-obsidian"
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
    </Drawer>
  );
}
