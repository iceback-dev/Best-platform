export class ApiError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function companyHeader() {
  const id = localStorage.getItem('ib_company');
  return id ? { 'X-Company-Id': id } : {};
}

export async function api(path, { method = 'GET', body, headers = {}, raw } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'include',
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...companyHeader(),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (raw) return res;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.error?.message || `Request failed (${res.status})`,
      res.status,
      data?.error?.code,
      data?.error?.details
    );
  }
  return data;
}

export async function upload(file, visibility = 'public') {
  const form = new FormData();
  form.append('file', file);
  form.append('visibility', visibility);
  const res = await fetch('/api/uploads', { method: 'POST', credentials: 'include', body: form, headers: companyHeader() });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data?.error?.message || 'Upload failed', res.status, data?.error?.code);
  return data.item;
}

export const get = (p) => api(p);
export const post = (p, body) => api(p, { method: 'POST', body });
export const patch = (p, body) => api(p, { method: 'PATCH', body });
export const del = (p) => api(p, { method: 'DELETE' });
export const put = (p, body) => api(p, { method: 'PUT', body });
