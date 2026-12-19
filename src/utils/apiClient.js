const TOKEN_KEY = 'lumbungsense_token';

export function getAuthToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setAuthToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(path, { ...options, headers });
  } catch {
    throw new Error("Server backend belum aktif. Jalankan 'npm run server' terlebih dahulu.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (HTTP ${res.status}).`);
  }
  return data;
}

export const apiClient = {
  register: (payload) =>
    request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  login: (payload) =>
    request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  loginDemo: () => request('/api/auth/demo', { method: 'POST' }),
  logout: () => request('/api/auth/logout', { method: 'POST' }).catch(() => ({ ok: true })),
  me: () => request('/api/auth/me'),
  getDashboard: () => request('/api/dashboard'),
  importLogs: (rows) =>
    request('/api/logs/import', { method: 'POST', body: JSON.stringify({ rows }) }),
  fetchBmkg: (adm4) => request(`/api/bmkg?adm4=${encodeURIComponent(adm4)}`),
  resolveLocation: (lat, lon) =>
    request('/api/location/resolve', { method: 'POST', body: JSON.stringify({ lat, lon }) }),
  syncAppsScript: (url) =>
    request('/api/sync/apps-script', { method: 'POST', body: JSON.stringify({ url }) }),
  evaluateAi: () => request('/api/ai/evaluate'),
  llmStatus: () => request('/api/llm/status'),
  llmAnalyze: () => request('/api/llm/analyze', { method: 'POST' }),
  llmChat: (message, history = []) =>
    request('/api/llm/chat', { method: 'POST', body: JSON.stringify({ message, history }) }),
  addAction: (payload) =>
    request('/api/aksi', { method: 'POST', body: JSON.stringify(payload) }),
  addIncident: (keterangan) =>
    request('/api/incidents', { method: 'POST', body: JSON.stringify({ keterangan }) }),
  deviceCommand: (wadah, command) =>
    request('/api/device/command', { method: 'POST', body: JSON.stringify({ wadah, command }) }),
  saveConfig: (config) =>
    request('/api/config', { method: 'PUT', body: JSON.stringify(config) }),
  testMqtt: () => request('/api/mqtt/test', { method: 'POST' }),
};
