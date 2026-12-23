// Every call to the backend lives here.
export const BASE = import.meta.env.VITE_API_BASE_URL || 'https://carecompare-backend.onrender.com';

export const session = {
  get: () => { try { return JSON.parse(sessionStorage.getItem('curecart')); } catch { return null; } },
  set: (value) => { try { value ? sessionStorage.setItem('curecart', JSON.stringify(value)) : sessionStorage.removeItem('curecart'); } catch { /* storage blocked */ } },
};

const messages = {
  400: 'Something in that request is not valid. Check your details and try again.',
  401: 'Please sign in again.',
  403: 'This needs a patient account.',
  409: 'That time or email is already taken. Choose another.',
  413: 'That file is too large. Use one under 5 MB.',
  415: 'Upload a JPG, PNG or PDF file.',
  429: 'Too many tries. Wait a minute, then try again.',
};

async function request(path, { method = 'GET', body, headers = {}, token } = {}) {
  const isForm = body instanceof FormData;
  let response;
  try {
    response = await fetch(BASE + path, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(body && !isForm && { 'Content-Type': 'application/json' }),
        ...headers,
      },
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    throw new Error('Could not reach the server. Check your connection; a sleeping server can take a minute to wake.');
  }
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = new Error(data?.detail || messages[response.status] || 'The server had a problem. Try again.');
    error.status = response.status;
    throw error;
  }
  return data;
}

const query = (params) => {
  const text = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v != null)).toString();
  return text ? `?${text}` : '';
};

export const api = {
  tests: () => request('/api/tests'),
  labs: () => request('/api/labs'),
  labTests: (id) => request(`/api/labs/${id}/tests`),
  optimize: (body, pincode) => request('/api/optimize' + query({ pincode }), { method: 'POST', body }),
  slots: (labId) => request(`/api/labs/${labId}/slots`),
  register: (body) => request('/api/auth/register', { method: 'POST', body }),
  login: (body) => request('/api/auth/login', { method: 'POST', body }),
  extract: (file, consent, token) => {
    const body = new FormData();
    body.append('file', file);
    return request(`/api/prescriptions/extract?consent=${consent}`, { method: 'POST', body, token });
  },
  confirm: (prescriptionId, diagnosticTestIds, token) =>
    request('/api/prescriptions/confirm', { method: 'POST', body: { prescriptionId, diagnosticTestIds }, token }),
  book: (bookings, key, token) =>
    request('/api/appointments/multi-book', { method: 'POST', body: { bookings }, headers: { 'Idempotency-Key': key }, token }),
};
