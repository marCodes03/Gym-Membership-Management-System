import { apiRequest } from './api';

export const attendanceService = {
  scanMember({ qr_or_code, scan_mode_code = 'STAFF_SCANNED_MEMBER' }) {
    return apiRequest('/attendance/scan-member', {
      method: 'POST',
      body: { qr_or_code, scan_mode_code },
    });
  },
  scanVenue(venue_qr_token) {
    return apiRequest('/attendance/scan-venue', {
      method: 'POST',
      body: { venue_qr_token },
    });
  },
  listLogs({ period = 'today', scan_mode = 'ALL', status = 'ALL', search, page = 1, limit = 25 } = {}) {
    const params = new URLSearchParams();
    params.set('period', period);
    if (scan_mode !== 'ALL') params.set('scan_mode', scan_mode);
    if (status !== 'ALL') params.set('status', status);
    if (search) params.set('search', search);
    params.set('page', String(page));
    params.set('limit', String(limit));
    return apiRequest(`/attendance/logs?${params.toString()}`);
  },
  getMyHistory({ page = 1, limit = 20 } = {}) {
    return apiRequest(`/attendance/my-history?page=${page}&limit=${limit}`);
  },
  getVenueQr() {
    return apiRequest('/attendance/venue-qr');
  },
  regenerateVenueQr() {
    return apiRequest('/attendance/venue-qr/regenerate', { method: 'POST' });
  },
};
