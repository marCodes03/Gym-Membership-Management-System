import { apiRequest } from './api';

export const memberService = {
  list({ search, status, page = 1, limit = 25 } = {}) {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (status && status !== 'ALL') params.set('status', status);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return apiRequest(`/members?${params.toString()}`);
  },
  create(payload) {
    return apiRequest('/members', { method: 'POST', body: payload });
  },
  update(id, payload) {
    return apiRequest(`/members/${id}`, { method: 'PUT', body: payload });
  },
  getSubscriptions(memberId) {
    return apiRequest(`/members/${memberId}/subscriptions`);
  },
};

export const subscriptionService = {
  getReferenceData() {
    return apiRequest('/subscriptions/reference-data');
  },
  enrollOrRenew(payload) {
    return apiRequest('/subscriptions/enroll', { method: 'POST', body: payload });
  },
  approve(subscriptionId) {
    return apiRequest(`/subscriptions/${subscriptionId}/approve`, { method: 'POST' });
  },
  freeze(subscriptionId, payload) {
    return apiRequest(`/subscriptions/${subscriptionId}/freeze`, { method: 'POST', body: payload });
  },
  unfreeze(subscriptionId) {
    return apiRequest(`/subscriptions/${subscriptionId}/unfreeze`, { method: 'POST' });
  },
  cancel(subscriptionId, payload) {
    return apiRequest(`/subscriptions/${subscriptionId}/cancel`, { method: 'POST', body: payload });
  },
};

export const memberPortalService = {
  getOverview() {
    return apiRequest('/member-portal/overview');
  },
  submitRequest(planId) {
    return apiRequest('/member-portal/requests', {
      method: 'POST',
      body: { plan_id: planId },
    });
  },
  cancelRequest(subscriptionId) {
    return apiRequest(`/member-portal/requests/${subscriptionId}`, { method: 'DELETE' });
  },
  updateProfile(payload) {
    return apiRequest('/member-portal/profile', { method: 'PUT', body: payload });
  },
};
