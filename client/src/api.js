const TOKEN_KEY = 'collabdocs.token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

async function request(path, { method = 'GET', body, formData } = {}) {
  const headers = {};
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: formData !== undefined ? formData : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const ct = res.headers.get('content-type') || '';
  if (!res.ok) {
    let msg = res.statusText;
    if (ct.includes('json')) {
      const data = await res.json().catch(() => null);
      if (data && data.error) msg = data.error;
    }
    throw new Error(msg);
  }
  if (res.status === 204) return null;
  return ct.includes('json') ? res.json() : res.blob();
}

export const api = {
  register: (username, password) =>
    request('/auth/register', { method: 'POST', body: { username, password } }),
  login: (username, password) =>
    request('/auth/login', { method: 'POST', body: { username, password } }),
  me: () => request('/auth/me'),

  listDocuments: () => request('/documents'),
  getDocument: (id) => request(`/documents/${id}`),
  createDocument: (payload = {}) => request('/documents', { method: 'POST', body: payload }),
  updateDocument: (id, patch) => request(`/documents/${id}`, { method: 'PATCH', body: patch }),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),
  importFile: (file, docId) => {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/documents/import${docId ? `?docId=${encodeURIComponent(docId)}` : ''}`, {
      method: 'POST',
      formData: fd,
    });
  },

  share: (id, { username, role }) =>
    request(`/documents/${id}/share`, { method: 'POST', body: { username, role } }),
  unshare: (id, username) => request(`/documents/${id}/share/${encodeURIComponent(username)}`, { method: 'DELETE' }),

  listAttachments: (id) => request(`/documents/${id}/attachments`),
  uploadAttachment: (id, file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request(`/documents/${id}/attachments`, { method: 'POST', formData: fd });
  },
  deleteAttachment: (id, attId) =>
    request(`/documents/${id}/attachments/${attId}`, { method: 'DELETE' }),
  async downloadAttachment(id, attId) {
    const res = await fetch(`/api/documents/${id}/attachments/${attId}/download`, {
      headers: { Authorization: `Bearer ${getToken()}` },
    });
    if (!res.ok) throw new Error('Download failed');
    const blob = await res.blob();
    const cd = res.headers.get('content-disposition') || '';
    const m = cd.match(/filename="?([^"]+)"?/);
    return { blob, filename: m ? m[1] : 'download' };
  },

  searchUsers: (q) => request(`/users?q=${encodeURIComponent(q)}`),
};
