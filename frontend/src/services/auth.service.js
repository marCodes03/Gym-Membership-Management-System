import { apiRequest } from './api';

export const authService = {
  getReferenceOptions() {
    return apiRequest('/auth/reference-options');
  },
  login(payload) {
    return apiRequest('/auth/login', { method: 'POST', body: payload });
  },
  register(payload) {
    return apiRequest('/auth/register', { method: 'POST', body: payload });
  },
  verifyRegistrationOtp(payload) {
    return apiRequest('/auth/verify-registration-otp', { method: 'POST', body: payload });
  },
  resendOtp(payload) {
    return apiRequest('/auth/resend-otp', { method: 'POST', body: payload });
  },
  forgotPassword(payload) {
    return apiRequest('/auth/forgot-password', { method: 'POST', body: payload });
  },
  resetPassword(payload) {
    return apiRequest('/auth/reset-password', { method: 'POST', body: payload });
  },
  getMe() {
    return apiRequest('/auth/me');
  },
};
