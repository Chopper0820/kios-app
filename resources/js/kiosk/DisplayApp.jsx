import React, { useMemo } from 'react';
import { useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import { formatDate, tr, ui } from '../lib/i18n';
import { initials } from '../lib/format';
import { Arcs, Clock, Ticker } from './Home';
import useKioskContent from './useKioskContent';
import VideoPlayer, { useActiveVideos } from './VideoPlayer';

/**
 * Second-screen display (/display/{code}): a TV or monitor next to the kiosk that
 * nobody touches. Plays the video playlist full-screen with the organization's
 * header, clock and announcement ticker. Follows the kiosk's "videos play on"
 * setting and refreshes itself like the touchscreen does.
 */
export default function DisplayApp() {
    const { code } = useParams();
    const { data, status, offline } = useKioskContent(code, 'display');

    const lang = data?.settings?.default_language || 'en';
    const t = ui(lang);
    const placement = data?.kiosk?.video_placement ?? 'kiosk';
    const videos = useActiveVideos(placement === 'kiosk' ? [] : data?.videos);

    const theme = useMemo(() => ({
        '--color-brand': data?.organization?.primary_color || '#0b3b8c',
        '--color-accent': data?.organization?.secondary_color || '#f2b705',
    }), [data]);

    if (status === 'loading') return <Message>{t.loading}</Message>;
    if (status === 'notfound' || (status === 'error' && !data)) {
        return (
            <Message>
                <Icon name={status === 'notfound' ? 'info' : 'wifiOff'} className="mb-6 size-14 text-white/60" />
                <p className="max-w-xl text-2xl leading-relaxed">{status === 'notfound' ? t.notFound : t.offline}</p>
                <p className="mt-4 text-white/60">Kiosk code: {code}</p>
            </Message>
        );
    }

    const org = data.organization;
    const announcements = data.modules.some((m) => m.key === 'announcements') ? data.announcements ?? [] : [];
    const pinned = announcements.filter((a) => a.is_pinned);
    const ticker = (pinned.length ? pinned : announcements).slice(0, 5);
    const tickerLabel = data.modules.find((m) => m.key === 'announcements')?.[lang === 'fil' ? 'label_fil' : 'label_en'] || 'News';

    const logo = org.logo_url
        ? <img src={org.logo_url} alt="" className="size-full rounded-full bg-white object-contain p-1.5" />
        : <span className="grid size-full place-items-center rounded-full bg-white font-extrabold text-brand">{initials(org.short_name || org.name)}</span>;

    const brandPanel = {
        background: 'linear-gradient(155deg, var(--color-brand) 0%, color-mix(in oklab, var(--color-brand) 72%, black) 100%)',
    };

    return (
        <div className="kiosk grid h-screen cursor-none grid-rows-[auto_1fr_auto] overflow-hidden bg-black text-white" style={theme}>
            <header className="relative flex items-center justify-between gap-8 overflow-hidden px-12 py-6" style={brandPanel}>
                <div className="flex items-center gap-5">
                    <div className="size-20 shrink-0 text-2xl">{logo}</div>
                    <div>
                        <p className="text-3xl font-bold leading-tight">{org.short_name || org.name}</p>
                        {org.tagline && <p className="mt-1 text-xl text-white/75">{org.tagline}</p>}
                    </div>
                </div>
                <Clock lang={lang} compact />
            </header>

            {videos.length > 0
                ? <VideoPlayer display videos={videos} lang={lang} className="min-h-0" />
                : <Standby data={data} lang={lang} t={t} placement={placement} brandPanel={brandPanel} />}

            {ticker.length > 0 ? <Ticker as="div" items={ticker} lang={lang} label={tickerLabel} /> : <span />}

            {offline && (
                <div role="status" className="fixed bottom-20 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-black/70 px-5 py-2 text-white/85">
                    <Icon name="wifiOff" className="size-5" />{t.offline}
                </div>
            )}
        </div>
    );
}

/** Shown when there's nothing to play: welcome message and the next event. */
function Standby({ data, lang, t, placement, brandPanel }) {
    const welcome = tr(data.settings, 'welcome', lang) || t.tapToStart;
    const nextEvent = data.modules.some((m) => m.key === 'events') ? data.events?.[0] : null;

    return (
        <div className="relative flex flex-col justify-center overflow-hidden px-16" style={brandPanel}>
            <Arcs />
            <h1 className="relative max-w-[22ch] text-7xl font-bold leading-[1.1]">{welcome}</h1>
            {nextEvent && (
                <div className="relative mt-12 flex max-w-3xl items-center gap-6 rounded-3xl bg-white/10 p-8 ring-1 ring-white/20">
                    <span className="grid size-20 shrink-0 place-items-center rounded-2xl bg-accent text-ink"><Icon name="calendar" className="size-10" /></span>
                    <span>
                        <span className="block text-xl font-bold text-accent">{lang === 'fil' ? 'Susunod na aktibidad' : 'Coming up'}</span>
                        <span className="mt-1 block text-4xl font-bold leading-tight">{tr(nextEvent, 'title', lang)}</span>
                        <span className="mt-2 block text-2xl text-white/75">
                            {formatDate(nextEvent.starts_at, lang, { weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                        </span>
                    </span>
                </div>
            )}
            {placement === 'kiosk' && (
                // For staff setting the screen up; small and out of the way for visitors.
                <p className="absolute bottom-6 right-10 text-base text-white/45">
                    Videos are set to play on the touchscreen only. To show them here, change this kiosk in Admin → Kiosk devices.
                </p>
            )}
        </div>
    );
}

function Message({ children }) {
    return <div className="flex h-screen flex-col items-center justify-center bg-ink p-10 text-center text-white">{children}</div>;
}
