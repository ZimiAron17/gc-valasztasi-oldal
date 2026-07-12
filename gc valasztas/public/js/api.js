// Thin fetch wrapper: sends the httpOnly auth cookie automatically, attaches
// the CSRF header on mutating requests, and normalizes error handling.
const Api = (() => {
  let csrfToken = null;

  async function ensureCsrfToken() {
    if (csrfToken) return csrfToken;
    const res = await fetch('/api/auth/csrf-token', { credentials: 'include' });
    const data = await res.json();
    csrfToken = data.csrfToken;
    return csrfToken;
  }

  async function request(method, url, { body, isForm = false } = {}) {
    const headers = {};
    let payload = body;

    if (!isForm && body !== undefined) {
      headers['Content-Type'] = 'application/json';
      payload = JSON.stringify(body);
    }

    if (method !== 'GET') {
      headers['x-csrf-token'] = await ensureCsrfToken();
    }

    const res = await fetch(url, {
      method,
      headers,
      body: method === 'GET' ? undefined : payload,
      credentials: 'include',
    });

    if (res.status === 204) return null;

    let data = null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      data = await res.json();
    }

    if (!res.ok) {
      const error = new Error(data?.message || `Kérés sikertelen (${res.status}).`);
      error.status = res.status;
      error.code = data?.code;
      error.errors = data?.errors;
      throw error;
    }

    return data;
  }

  return {
    get: (url) => request('GET', url),
    post: (url, body, opts) => request('POST', url, { body, ...opts }),
    put: (url, body, opts) => request('PUT', url, { body, ...opts }),
    patch: (url, body, opts) => request('PATCH', url, { body, ...opts }),
    delete: (url) => request('DELETE', url),
  };
})();
