import { getToken } from './session.js';

const rawBase = import.meta.env.VITE_API_URL || '';

if (!rawBase) {
  console.warn('[api] Missing VITE_API_URL. Set it to your backend /api URL (e.g. https://your-api.onrender.com/api).');
}

const BASE = rawBase.replace(/\/$/, '');

/** Origin of the API server, used for Socket.io and legacy /uploads image paths. */
export const API_ORIGIN = BASE.replace(/\/api$/, '');

export class ApiError extends Error {
  constructor(message, { status, code, errors } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.errors = errors || [];
  }

  /** Field-level validation errors as { field: message } */
  get fieldErrors() {
    return Object.fromEntries(this.errors.map((e) => [e.field, e.message]));
  }
}

export function buildApiUrl(path) {
  if (!BASE) throw new ApiError('Missing VITE_API_URL. Configure the frontend environment with your backend /api URL.');
  return `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

function toQuery(params) {
  if (!params) return '';
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  });
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

/**
 * fetch wrapper:
 *  - attaches the stored JWT automatically (pass token: null to skip)
 *  - JSON-encodes plain objects, passes FormData through untouched
 *  - throws ApiError with status / code / field errors
 *  - broadcasts `auth:expired` when the server rejects the session
 */
export async function api(path, { method = 'GET', body, token, query, signal } = {}) {
  const headers = {};
  const authToken = token === undefined ? getToken() : token;
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let payload = body;
  if (body && !(body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  let res;
  try {
    res = await fetch(buildApiUrl(path) + toQuery(query), { method, headers, body: payload, signal });
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. If the API was idle it may take up to a minute to wake up — please retry.', {
      status: 0,
      code: 'NETWORK_ERROR'
    });
  }

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }

  if (!res.ok) {
    const error = new ApiError(data?.message || `Request failed (${res.status})`, {
      status: res.status,
      code: data?.code,
      errors: data?.errors
    });

    const sessionCodes = ['TOKEN_EXPIRED', 'TOKEN_INVALID', 'TOKEN_REVOKED', 'USER_NOT_FOUND', 'ACCOUNT_SUSPENDED'];
    if (authToken && sessionCodes.includes(data?.code)) {
      window.dispatchEvent(new CustomEvent('auth:expired', { detail: { message: error.message } }));
    }
    throw error;
  }

  return data;
}
