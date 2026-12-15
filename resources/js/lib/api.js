const TOKEN_KEY = 'kiosk_admin_token';

export const token = {
    get: () => { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
    set: (v) => { try { v ? localStorage.setItem(TOKEN_KEY, v) : localStorage.removeItem(TOKEN_KEY); } catch { /* ignore */ } },
};

export class ApiError extends Error {
    constructor(status, body) {
        super(body?.message || `Request failed (${status})`);
        this.status = status;
        this.errors = body?.errors || {};
    }
}

/**
 * JSON body, even when PHP printed a warning before it (e.g. an upload problem),
 * so the real error message still reaches the screen.
 */
function parseBody(text) {
    if (!text) return null;
    try { return JSON.parse(text); } catch { /* fall through */ }
    const start = text.indexOf('{');
    if (start > 0) {
        try { return JSON.parse(text.slice(start)); } catch { /* not JSON */ }
    }
    return null;
}

export async function api(path, { method = 'GET', body, auth = true } = {}) {
    const headers = { Accept: 'application/json' };
    const isForm = body instanceof FormData;
    if (body && !isForm) headers['Content-Type'] = 'application/json';
    const t = auth && token.get();
    if (t) headers.Authorization = `Bearer ${t}`;

    const res = await fetch(`/api${path}`, {
        method,
        headers,
        body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
    });

    const data = res.status === 204 ? null : parseBody(await res.text());

    if (res.status === 401 && auth) {
        token.set(null);
        window.dispatchEvent(new Event('admin:unauthorized'));
    }
    if (!res.ok) throw new ApiError(res.status, data);
    return data;
}
