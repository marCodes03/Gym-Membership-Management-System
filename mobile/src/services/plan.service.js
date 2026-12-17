import { apiRequest } from './api';

export const planService = {
  list({ search, status } = {}) {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status && status !== 'ALL') params.set('status', status);
    const qs = params.toString();
    return apiRequest(`/plans${qs ? `?${qs}` : ''}`);
  },
  create(payload) {
    return apiRequest('/plans', { method: 'POST', body: payload });
  },
  update(id, payload) {
    return apiRequest(`/plans/${id}`, { method: 'PUT', body: payload });
  },
  toggleStatus(id, isActive) {
    return apiRequest(`/plans/${id}/status`, {
      method: 'PATCH',
      body: { is_active: isActive },
    });
  },
};
