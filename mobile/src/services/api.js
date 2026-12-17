export const STORAGE_KEYS = {
  TOKEN: 'gym_auth_token',
  USER: 'gym_auth_user',
  ACTIVE_SCREEN: 'gym_active_screen',
  SIDEBAR_COLLAPSED: 'mm_sidebar_collapsed',
};

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api/v1';

export class ApiError extends Error {
  constructor(message, code = 'API_ERROR', status = 400, details = null) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export async function apiRequest(path, { method = 'GET', body, token } = {}) {
  const authToken = token !== undefined ? token : localStorage.getItem(STORAGE_KEYS.TOKEN);
  const headers = {
    'Content-Type': 'application/json',
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (_err) {
    throw new ApiError('Unable to reach the server. Please check your connection and try again.', 'NETWORK_ERROR', 0);
  }

  const json = await response.json().catch(() => null);
  if (!response.ok || !json || json.success === false) {
    const message =
      json?.error?.message || 'Something went wrong while processing your request. Please try again.';
    const code = json?.error?.code || 'REQUEST_FAILED';
    throw new ApiError(message, code, response.status, json?.error?.details || null);
  }

  return json;
}
