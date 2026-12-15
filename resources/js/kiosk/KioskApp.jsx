import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { ui } from '../lib/i18n';
import Home from './Home';
import ModuleScreen from './ModuleScreen';
import SearchScreen from './SearchScreen';
import Icon from '../components/Icon';
import useKioskContent from './useKioskContent';

export default function KioskApp() {
    const { code } = useParams();
    const { data, status, offline } = useKioskContent(code);
    const [lang, setLang] = useState(null);
    const [screen, setScreen] = useState({ name: 'home' }); // home | module | search

    const defaultLang = data?.settings?.default_language || 'en';
    const currentLang = lang || defaultLang;
    const t = ui(currentLang);

    // Touchscreen: no page scrollbar (scrolling still works). Removed when leaving the kiosk.
    useEffect(() => {
        document.documentElement.classList.add('kiosk-screen');
        return () => document.documentElement.classList.remove('kiosk-screen');
    }, []);
    // Every screen starts at the top.
    useEffect(() => { window.scrollTo(0, 0); }, [screen]);

    // Idle reset: go back to the home screen and default language.
    const goHome = useCallback(() => { setScreen({ name: 'home' }); }, []);
    useEffect(() => {
        if (!data) return;
        const timeoutMs = (data.settings?.idle_timeout_seconds || 90) * 1000;
        let timer;
        const reset = () => {
            clearTimeout(timer);
            timer = setTimeout(() => { setScreen({ name: 'home' }); setLang(null); window.scrollTo(0, 0); }, timeoutMs);
        };
        const events = ['pointerdown', 'keydown', 'wheel', 'touchmove'];
        events.forEach((e) => window.addEventListener(e, reset, { passive: true }));
        reset();
        return () => { clearTimeout(timer); events.forEach((e) => window.removeEventListener(e, reset)); };
    }, [data]);

    const logView = useCallback((module, item) => {
        fetch(`/api/kiosk/${encodeURIComponent(code)}/activity`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
            body: JSON.stringify({ module, item_id: item?.id ?? null, item_title: item ? (item.title_en || item.name_en || item.question_en) : null }),
            keepalive: true,
        }).catch(() => {});
    }, [code]);

    const theme = useMemo(() => ({
        '--color-brand': data?.organization?.primary_color || '#0b3b8c',
        '--color-accent': data?.organization?.secondary_color || '#f2b705',
    }), [data]);

    if (status === 'loading') {
        return <Centered>{t.loading}</Centered>;
    }
    if (status === 'notfound' || (status === 'error' && !data)) {
        return (
            <Centered>
                <Icon name={status === 'notfound' ? 'info' : 'wifiOff'} className="size-14 text-ink-soft mb-6" />
                <p className="max-w-xl text-2xl leading-relaxed">
                    {status === 'notfound' ? t.notFound : t.offline}
                </p>
                <p className="mt-4 text-ink-soft">Kiosk code: {code}</p>
            </Centered>
        );
    }

    const shared = { data, lang: currentLang, setLang, t, goHome, logView };

    return (
        <div className="kiosk min-h-full" style={theme}>
            {screen.name === 'home' && (
                <Home {...shared}
                    openModule={(key, itemId) => { setScreen({ name: 'module', key, itemId }); logView(key); }}
                    openSearch={() => setScreen({ name: 'search' })} />
            )}
            {screen.name === 'module' && (
                <ModuleScreen key={screen.key + (screen.itemId ?? '')} {...shared} moduleKey={screen.key} initialItemId={screen.itemId}
                    openModule={(key, itemId) => setScreen({ name: 'module', key, itemId })} />
            )}
            {screen.name === 'search' && (
                <SearchScreen {...shared} openModule={(key, itemId) => setScreen({ name: 'module', key, itemId })} />
            )}
            {offline && (
                <div role="status" className="fixed bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-3 rounded-full bg-ink px-6 py-3 text-white shadow-lg">
                    <Icon name="wifiOff" className="size-5" />
                    {t.offline}
                </div>
            )}
        </div>
    );
}

function Centered({ children }) {
    return <div className="flex min-h-full flex-col items-center justify-center p-10 text-center text-ink">{children}</div>;
}
