import { apiRequest } from './api';

export const notificationService = {
  list({ typeCode = 'ALL', unreadOnly = false, limit = 30 } = {}) {
    const params = new URLSearchParams();
    if (typeCode !== 'ALL') params.set('type_code', typeCode);
    if (unreadOnly) params.set('unread_only', 'true');
    params.set('limit', String(limit));
    return apiRequest(`/notifications?${params.toString()}`);
  },
  markAsRead(id) {
    return apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
  },
  markAllAsRead() {
    return apiRequest('/notifications/read-all', { method: 'PATCH' });
  },
};

export const dashboardService = {
  getSummary(period = 'today') {
    return apiRequest(`/dashboard/summary?period=${encodeURIComponent(period)}`);
  },
};

export const settingsService = {
  getProfile() {
    return apiRequest('/settings/profile');
  },
  updateProfile(payload) {
    return apiRequest('/settings/profile', { method: 'PUT', body: payload });
  },
  listAuditLogs({ page = 1, limit = 50, search } = {}) {
    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('limit', String(limit));
    if (search) params.set('search', search);
    return apiRequest(`/settings/audit-logs?${params.toString()}`);
  },
};
