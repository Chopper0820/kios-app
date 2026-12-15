import { useCallback, useEffect, useRef, useState } from 'react';

const POLL_MS = 30_000;
const FULL_REFRESH_MS = 5 * 60_000;

const cacheKey = (code, screen) => `kiosk_content_${code}${screen ? `_${screen}` : ''}`;

function readCache(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function writeCache(key, data) {
    try { localStorage.setItem(key, JSON.stringify(data)); } catch { /* storage full or blocked */ }
}

/**
 * Loads a kiosk's content, keeps the last copy for offline use, polls the cheap
 * version endpoint every 30 s and does a full refresh every 5 min (so time-based
 * items update even when nobody edits content).
 *
 * `screen` is "display" for the second-screen page, which doesn't count toward
 * the touchscreen's "last seen" status.
 */
export default function useKioskContent(code, screen = null) {
    const key = cacheKey(code, screen);
    const query = screen ? `?screen=${encodeURIComponent(screen)}` : '';
    const [data, setData] = useState(() => readCache(key));
    const [status, setStatus] = useState(data ? 'ready' : 'loading'); // loading | ready | notfound | error
    const [offline, setOffline] = useState(false);
    const versionRef = useRef(data?.version ?? null);

    const load = useCallback(async () => {
        try {
            const res = await fetch(`/api/kiosk/${encodeURIComponent(code)}/content${query}`, { headers: { Accept: 'application/json' } });
            if (res.status === 404 || res.status === 403) { setStatus('notfound'); return; }
            if (!res.ok) throw new Error(String(res.status));
            const json = await res.json();
            versionRef.current = json.version;
            setData(json);
            writeCache(key, json);
            setStatus('ready');
            setOffline(false);
        } catch {
            setOffline(true);
            setStatus((s) => (s === 'loading' ? 'error' : s));
        }
    }, [code, key, query]);

    useEffect(() => {
        load();
        const timer = setInterval(async () => {
            try {
                const res = await fetch(`/api/kiosk/${encodeURIComponent(code)}/version${query}`, { headers: { Accept: 'application/json' } });
                if (!res.ok) throw new Error();
                const { version } = await res.json();
                setOffline(false);
                if (version !== versionRef.current) load();
            } catch {
                setOffline(true);
            }
        }, POLL_MS);
        const full = setInterval(load, FULL_REFRESH_MS);
        return () => { clearInterval(timer); clearInterval(full); };
    }, [code, query, load]);

    return { data, status, offline };
}
