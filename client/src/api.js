// Thin wrapper around the FraudShield REST API. Every call returns parsed JSON or throws an Error
// whose message is safe to show to the user.

const BASE = '/api';

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
  } catch {
    throw new Error('Cannot reach the FraudShield API. Is the server running on port 5000?');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const fieldErrors = data.details && typeof data.details === 'object' ? Object.values(data.details).join(' ') : '';
    throw new Error([data.message, fieldErrors].filter(Boolean).join(': ') || `Request failed (${res.status})`);
  }
  return data;
}

const toQuery = (params) => {
  const search = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''),
  );
  const qs = search.toString();
  return qs ? `?${qs}` : '';
};

export const api = {
  health: () => request('/health'),
  customers: () => request('/customers'),
  summary: (userId) => request(`/analytics/summary${toQuery({ userId })}`),
  briefing: (userId) => request(`/analytics/briefing${toQuery({ userId })}`),
  transactions: (params) => request(`/transactions${toQuery(params)}`),
  scoreTransaction: (body) => request('/transactions', { method: 'POST', body: JSON.stringify(body) }),
  review: (id, body) => request(`/transactions/${id}/review`, { method: 'PATCH', body: JSON.stringify(body) }),
  seed: () => request('/seed', { method: 'POST' }),
};
