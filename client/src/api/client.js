export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

const API_BASE = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

async function request(path, options = {}) {
  const { method = 'GET', body, params } = options;

  let url = `${API_BASE}${path}`;
  if (params) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && String(value).trim() !== '') {
        search.set(key, String(value));
      }
    }
    const qs = search.toString();
    if (qs) url += `?${qs}`;
  }

  const headers = {};
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    data = await res.json();
  }

  if (!res.ok) {
    const message = data?.error || data?.message || `Request failed (${res.status}).`;
    const details = Array.isArray(data?.details) ? data.details : [];
    throw new ApiError(message, res.status, details);
  }

  return data;
}

export const api = {
  getHealth: () => request('/api/health'),
  getMeta: () => request('/api/meta'),
  getStats: () => request('/api/items/stats'),
  listItems: (params) => request('/api/items', { params }),
  getItem: (id) => request(`/api/items/${id}`),
  createItem: (payload) => request('/api/items', { method: 'POST', body: payload }),
  updateItem: (id, payload) => request(`/api/items/${id}`, { method: 'PATCH', body: payload }),
  deleteItem: (id) => request(`/api/items/${id}`, { method: 'DELETE' }),
  getItemMatches: (id, params) => request(`/api/items/${id}/matches`, { params }),
  markItemReturned: (id) => request(`/api/items/${id}/return`, { method: 'PATCH' }),
  getItemClaims: (id) => request(`/api/items/${id}/claims`),
  createClaim: (id, payload) => request(`/api/items/${id}/claims`, { method: 'POST', body: payload }),
  listClaims: (params) => request('/api/claims', { params }),
  resolveClaim: (id, payload) => request(`/api/claims/${id}`, { method: 'PATCH', body: payload }),
};
