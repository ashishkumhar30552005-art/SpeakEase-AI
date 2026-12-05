export const API = import.meta.env.VITE_API_URL ?? 'http://localhost:5000';
export const ML = import.meta.env.VITE_ML_URL ?? 'http://localhost:8000';

export const getToken = () => localStorage.getItem('se_token');
export const setToken = (t) => (t ? localStorage.setItem('se_token', t) : localStorage.removeItem('se_token'));

async function request(base, path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new Error(`Cannot reach the server (${base}). Is it running?`);
  }
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  if (!res.ok) {
    const err = new Error(data?.error || data?.detail || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export const api = {
  get: (p) => request(API + '/api', p),
  post: (p, body) => request(API + '/api', p, { method: 'POST', body }),
  put: (p, body) => request(API + '/api', p, { method: 'PUT', body }),
  del: (p) => request(API + '/api', p, { method: 'DELETE' })
};

export const ml = {
  get: (p) => request(ML, p, { auth: false }),
  post: (p, body) => request(ML, p, { method: 'POST', body, auth: false })
};
