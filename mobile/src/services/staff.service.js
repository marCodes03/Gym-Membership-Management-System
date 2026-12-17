import { apiRequest } from './api';

export const staffService = {
  list({ search = '', role_code = 'ALL', page = 1, limit = 50 } = {}) {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (role_code && role_code !== 'ALL') params.set('role_code', role_code);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return apiRequest(`/staff?${params.toString()}`);
  },
  create(payload) {
    return apiRequest('/staff', { method: 'POST', body: payload });
  },
  update(id, payload) {
    return apiRequest(`/staff/${id}`, { method: 'PUT', body: payload });
  },
  resetPassword(id, payload) {
    return apiRequest(`/staff/${id}/reset-password`, { method: 'POST', body: payload });
  },
};
