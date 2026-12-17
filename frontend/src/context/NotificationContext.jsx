import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { notificationService } from '../services/executive.service';

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const canReceive = isAuthenticated && ['ADMIN', 'OWNER'].includes(user?.role_code);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(
    async ({ typeCode = 'ALL', unreadOnly = false } = {}) => {
      if (!canReceive) return;
      setLoading(true);
      try {
        const res = await notificationService.list({ typeCode, unreadOnly, limit: 40 });
        setNotifications(res.data.notifications || []);
        setUnreadCount(Number(res.data.unread_count || 0));
      } catch {
        // Silently skip transient poll errors
      } finally {
        setLoading(false);
      }
    },
    [canReceive]
  );

  useEffect(() => {
    if (!canReceive) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    refresh();
    const interval = setInterval(() => refresh(), 30000);
    return () => clearInterval(interval);
  }, [canReceive, refresh]);

  const markAsRead = useCallback(
    async (id) => {
      if (!canReceive) return;
      const res = await notificationService.markAsRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n))
      );
      setUnreadCount(Number(res.data.unread_count || 0));
    },
    [canReceive]
  );

  const markAllAsRead = useCallback(async () => {
    if (!canReceive) return;
    await notificationService.markAllAsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }, [canReceive]);

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        loading,
        canReceive,
        refresh,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationProvider');
  return ctx;
}
