import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { formatDate, tr } from '../lib/i18n';
import { initials } from '../lib/format';
import LanguageToggle from './LanguageToggle';
import VideoPlayer, { useActiveVideos } from './VideoPlayer';

const DESCRIPTIONS = {
    en: {
        announcements: 'Latest news and notices',
        services: 'Requirements, steps and fees',
        offices: 'Who to see and where to go',
        events: 'Upcoming activities and schedules',
        faqs: 'Quick answers to common questions',
        pages: 'Who we are and what we do',
        orgchart: 'Our offices and the people who lead them',
    },
    fil: {
        announcements: 'Mga bagong balita at abiso',
        services: 'Requirements, hakbang at bayad',
        offices: 'Sino ang lalapitan at saan pupunta',
        events: 'Mga darating na aktibidad',
        faqs: 'Mabilis na sagot sa mga karaniwang tanong',
        pages: 'Sino kami at ano ang aming ginagawa',
        orgchart: 'Ang aming mga tanggapan at ang mga namumuno rito',
    },
};

/** Built-in sections use fixed copy; custom sections use the description the admin wrote. */
export const describe = (m, lang) => DESCRIPTIONS[lang]?.[m.key] || DESCRIPTIONS.en[m.key]
    || (lang === 'fil' ? m.description_fil || m.description_en : m.description_en) || '';

const labelOf = (m, lang) => (lang === 'fil' ? m.label_fil || m.label_en : m.label_en);
const titleOf = (item, lang) => tr(item, 'title', lang) || tr(item, 'name', lang) || tr(item, 'question', lang);

/** One line of live content per large tile, so tiles say what's inside, not just a name. */
function preview(data, key, lang) {
    const items = data[key] || [];
    if (!items.length) return '';
    switch (key) {
        case 'services': return tr(items[0], 'title', lang);
        case 'offices': return items.slice(0, 4).map((o) => o.acronym || tr(o, 'name', lang)).join(' · ');
        case 'events': return `${formatDate(items[0].starts_at, lang, { month: 'short', day: 'numeric' })} — ${tr(items[0], 'title', lang)}`;
        case 'faqs': return tr(items[0], 'question', lang);
        case 'orgchart': {
            const head = items.find((u) => u.officials?.length)?.officials[0];
            return head ? `${head.name} — ${tr(head, 'position', lang) || ''}`.replace(/ — $/, '') : '';
        }
        default: return tr(items[0], 'title', lang);
    }
}

/**
 * Top tasks: what visitors opened most in the last 30 days (still published),
 * topped up with the first services when there's little history yet.
 */
function mostRequested(data, limit = 4) {
    const out = [];
    const seen = new Set();
    const add = (module, item) => {
        const k = `${module}:${item.id}`;
        if (out.length < limit && !seen.has(k)) { seen.add(k); out.push({ module, item }); }
    };
    for (const p of data.popular || []) {
        const item = (data[p.module] || []).find((i) => i.id === p.item_id);
        if (item) add(p.module, item);
    }
    for (const s of data.services || []) add('services', s);
    return out;
}

/**
 * Columns for the section grid, and how wide each tile is on a 12-column grid.
 * A short last row stretches to fill the width, so no tile is left on its own
 * next to an empty gap (7 sections → 4 + 3).
 */
function gridPlan(n, cols) {
    const rem = n % cols;
    const firstOfLast = rem ? n - rem : n;
    return (i) => (i >= firstOfLast ? 12 / rem : 12 / cols);
}
const SPAN = { 3: 'col-span-3', 4: 'col-span-4', 6: 'col-span-6', 12: 'col-span-12' };

/**
 * One scrolling column for portrait kiosks, tablets and phones (and phones held
 * sideways); the side-by-side layout only where there is room for it.
 */
function useStacked() {
    const query = '(orientation: portrait), (max-width: 1023px), (max-height: 539px)';
    const [portrait, setPortrait] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const on = () => setPortrait(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    return portrait;
}

const brandPanel = {
    background: 'linear-gradient(160deg, var(--color-brand) 0%, color-mix(in oklab, var(--color-brand) 70%, black) 100%)',
};

export default function Home({ data, lang, setLang, t, openModule, openSearch }) {
    const stacked = useStacked();
    const org = data.organization;
    const welcome = tr(data.settings, 'welcome', lang) || t.tapToStart;
    const enabled = new Set(data.modules.map((m) => m.key));
    const announcements = enabled.has('announcements') ? data.announcements ?? [] : [];
    const pinned = announcements.filter((a) => a.is_pinned);
    const ticker = (pinned.length ? pinned : announcements).slice(0, 5);
    const nextEvent = enabled.has('events') ? data.events?.[0] : null;
    // Show up to 4 top tasks, fewer if the panel would overflow (long Filipino text,
    // shorter screens). Re-measured whenever the content or language changes.
    const panelRef = useRef(null);
    const [topLimit, setTopLimit] = useState(4);
    // Tile density: 0 = large with preview, 1 = large without preview, 2 = compact.
    // Steps down until every tile fits the space (short screens, long Filipino labels).
    const tilesRef = useRef(null);
    const [density, setDensity] = useState(0);
    const viewport = useViewportSize();
    // Width of the area beside the welcome panel, to decide how many tile columns fit.
    const mainRef = useRef(null);
    const [mainWidth, setMainWidth] = useState(1300);
    useLayoutEffect(() => {
        const el = mainRef.current;
        if (!el) return undefined;
        const ro = new ResizeObserver(([entry]) => setMainWidth(Math.round(entry.contentRect.width)));
        ro.observe(el);
        return () => ro.disconnect();
    }, [stacked]);
    useLayoutEffect(() => { setTopLimit(4); setDensity(0); }, [data, lang, stacked, viewport, mainWidth]);
    useLayoutEffect(() => {
        const el = panelRef.current;
        if (el && topLimit > 1 && el.scrollHeight > el.clientHeight + 1) setTopLimit((l) => l - 1);
        const ul = tilesRef.current;
        if (ul && density < 2 && !stacked) {
            // Check each tile, not the list: the entrance animation moves tiles and would look like overflow.
            const spills = [...ul.querySelectorAll('button')].some((b) => b.scrollHeight > b.clientHeight + 1);
            if (spills) setDensity((d) => d + 1);
        }
    });
    // Phones: three top tasks keep the topics within a thumb's reach.
    const top = mostRequested(data, stacked && window.innerWidth < 640 ? Math.min(3, topLimit) : topLimit);
    const moduleOf = (key) => data.modules.find((m) => m.key === key);

    // "Second screen only": the playlist moves to /display/{code} and the touchscreen
    // keeps the large tiles.
    const videosHere = (data.kiosk?.video_placement ?? 'kiosk') !== 'display';
    const videos = useActiveVideos(videosHere ? data.videos : []);
    const hasVideos = videos.length > 0;

    const n = data.modules.length;
    const phone = window.innerWidth < 640;
    const preferred = hasVideos ? (n <= 4 ? n : n <= 6 ? 3 : 4) : (n <= 4 ? 2 : n <= 6 ? 3 : 4);
    const fits = mainWidth >= 1100 ? 4 : mainWidth >= 760 ? 3 : 2;
    const cols = stacked ? (phone || n <= 4 ? 2 : 3) : Math.min(preferred, fits);
    const span = gridPlan(n, Math.max(1, cols));
    // Side-by-side layout: compact buttons when a video shares the space or large
    // tiles would not fit. Stacked layout: medium cards at their natural height.
    const size = stacked ? 'medium' : hasVideos || density >= 2 ? 'compact' : 'large';
    const showPreview = size === 'large' && density === 0;
    // When even compact buttons don't fit, rows keep a usable height and the area scrolls.
    const ulFit = stacked ? 'flex-1' : hasVideos ? 'shrink-0'
        : density >= 2 ? 'flex-1 [grid-auto-rows:minmax(5.5rem,1fr)]' : 'min-h-0 flex-1';

    const tiles = (
        <ul ref={tilesRef} className={`grid auto-rows-fr grid-cols-12 gap-3 sm:gap-4 ${ulFit}`}>
            {data.modules.map((m, i) => (
                <li key={m.key} className={`${SPAN[span(i)]} min-h-0 animate-rise`} style={{ animationDelay: `${i * 40}ms` }}>
                    <SectionTile module={m} label={labelOf(m, lang)} description={describe(m, lang)}
                        preview={showPreview ? preview(data, m.key, lang) : ''} size={size}
                        onClick={() => openModule(m.key)} />
                </li>
            ))}
        </ul>
    );

    const searchBar = (
        <button type="button" onClick={openSearch}
            className="flex min-h-14 w-full shrink-0 items-center gap-3 rounded-2xl bg-white px-2.5 text-left text-lg text-ink-soft shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line transition-shadow hover:ring-brand/50 sm:min-h-16 sm:gap-4 sm:px-3 sm:text-[1.4rem]">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-white sm:size-11"><Icon name="search" className="size-5 sm:size-6" /></span>
            <span className="min-w-0 flex-1 truncate">{t.searchPlaceholder}</span>
            <span className="hidden rounded-xl bg-paper px-5 py-2 text-lg font-bold text-brand ring-1 ring-line sm:block">{t.search}</span>
        </button>
    );

    const topTasks = top.length > 0 && (
        <section aria-labelledby="top-tasks">
            <h2 id="top-tasks" className="mb-3 text-base font-bold text-white/75 sm:text-lg">{t.mostRequested}</h2>
            <ul className={`grid gap-2.5 ${stacked ? 'md:grid-cols-2' : ''}`}>
                {top.map(({ module, item }) => (
                    <li key={`${module}:${item.id}`}>
                        <button type="button" onClick={() => openModule(module, item.id)}
                            className="group flex size-full items-center gap-3 rounded-2xl bg-white/[0.08] px-3.5 py-3 text-left ring-1 ring-white/15 transition-colors hover:bg-white/[0.14] active:bg-white/[0.18] sm:gap-4 sm:px-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-brand sm:size-11">
                                <Icon name={moduleOf(module)?.icon || 'file'} className="size-5 sm:size-6" />
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="line-clamp-2 text-[1.05rem] font-bold leading-snug sm:text-[1.2rem]">{titleOf(item, lang)}</span>
                                <span className="mt-0.5 block truncate text-sm text-white/65 sm:text-[0.95rem]">{moduleOf(module) ? labelOf(moduleOf(module), lang) : ''}</span>
                            </span>
                            <Icon name="chevron" className="size-6 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5" />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );

    const comingUp = nextEvent && (
        <button type="button" onClick={() => openModule('events', nextEvent.id)}
            className="group flex w-full items-center gap-4 rounded-2xl bg-white/[0.08] p-4 text-left ring-1 ring-white/15 transition-colors hover:bg-white/[0.14]">
            <span className="grid w-16 shrink-0 place-items-center rounded-xl bg-accent py-2 text-ink">
                <span className="text-sm font-bold uppercase leading-none">{formatDate(nextEvent.starts_at, lang, { month: 'short' })}</span>
                <span className="text-3xl font-extrabold leading-none tabular-nums">{formatDate(nextEvent.starts_at, lang, { day: 'numeric' })}</span>
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-base font-bold text-accent">{t.comingUp}</span>
                <span className="line-clamp-2 text-[1.2rem] font-bold leading-snug">{tr(nextEvent, 'title', lang)}</span>
                <span className="block text-[0.95rem] text-white/70">
                    {formatDate(nextEvent.starts_at, lang, { weekday: 'long', hour: 'numeric', minute: '2-digit' })}
                </span>
            </span>
            <Icon name="chevron" className="size-6 shrink-0 text-white/60" />
        </button>
    );

    const help = (
        <div className="flex items-center gap-4 border-t border-white/15 pt-5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white/10 text-accent"><Icon name="question" className="size-6" /></span>
            <p className="min-w-0 text-[1.05rem] leading-snug text-white/80">
                <span className="font-bold text-white">{t.needHelp}</span> {t.helpDesk}
                {org.contact_phone && <span className="block">{t.callUs} <span className="font-bold tabular-nums text-white">{org.contact_phone}</span></span>}
            </p>
        </div>
    );

    const tickerBar = ticker.length > 0 && (
        <Ticker items={ticker} lang={lang} label={labelOf(moduleOf('announcements') ?? { label_en: 'News' }, lang)}
            onOpen={() => openModule('announcements', ticker[0].id)} />
    );

    const topBar = <TopBar org={org} lang={lang} setLang={setLang} />;

    if (stacked) {
        // One column that scrolls as a page; the top bar and ticker stay in place.
        return (
            <div className="flex min-h-dvh flex-col">
                <div className="sticky top-0 z-20">{topBar}</div>
                <header className="relative overflow-hidden px-5 pb-7 pt-6 text-white sm:px-10 sm:pb-9 sm:pt-9" style={brandPanel}>
                    <Arcs className="-right-40 -top-40 size-[22rem] sm:-right-44 sm:-top-44 sm:size-[30rem]" />
                    <div className="relative">
                        <h1 className="max-w-[22ch] text-[1.85rem] font-bold leading-[1.15] sm:text-[2.9rem] sm:leading-[1.12]">{welcome}</h1>
                        <p className="mt-2 text-base text-white/75 sm:mt-3 sm:text-xl">{t.welcomeSub}</p>
                    </div>
                    <div className="relative mt-5 sm:mt-7">{searchBar}</div>
                    {(topTasks || comingUp) && (
                        <div className="relative mt-6 space-y-4 sm:mt-8 sm:space-y-5">
                            {topTasks}
                            {comingUp}
                        </div>
                    )}
                </header>
                <main className="flex flex-1 flex-col gap-4 px-4 py-5 sm:gap-5 sm:p-8">
                    {hasVideos && <VideoPlayer videos={videos} lang={lang} t={t} className="aspect-video w-full shrink-0" />}
                    <h2 className="px-1 text-lg font-bold text-ink-soft sm:text-xl">{t.browseTopics}</h2>
                    {tiles}
                    <div className="mt-auto shrink-0 rounded-2xl px-5 py-4 text-white sm:px-6 sm:py-5 [&>div]:border-0 [&>div]:pt-0" style={brandPanel}>{help}</div>
                </main>
                {tickerBar && <div className="sticky bottom-0 z-20">{tickerBar}</div>}
            </div>
        );
    }

    return (
        <div className="grid h-dvh min-h-[540px] grid-rows-[auto_minmax(0,1fr)_auto]">
            {topBar}
            <div className="grid min-h-0 grid-cols-[minmax(330px,30%)_1fr] xl:grid-cols-[minmax(380px,30%)_1fr]">
                <aside ref={panelRef} className="relative flex min-h-0 flex-col gap-7 overflow-hidden px-7 py-9 text-white xl:px-10 short:gap-5 short:py-6" style={brandPanel}>
                    {/* Tucked into the top corner, behind the welcome line rather than across the cards */}
                    <Arcs className="-right-52 -top-52 size-[28rem]" />
                    <div className="relative">
                        <h1 className="text-[2.3rem] font-bold leading-[1.12] xl:text-[2.85rem] short:text-[2rem] short:xl:text-[2.4rem]">{welcome}</h1>
                        <p className="mt-3 text-xl leading-snug text-white/75">{t.welcomeSub}</p>
                    </div>
                    <div className="relative">{topTasks}</div>
                    <div className="relative mt-auto space-y-5">
                        {comingUp}
                        {help}
                    </div>
                </aside>

                <main ref={mainRef} className="flex min-h-0 flex-col gap-5 overflow-y-auto px-6 py-7 [scrollbar-width:none] xl:px-10 short:gap-4 short:py-5">
                    {hasVideos && <VideoPlayer videos={videos} lang={lang} t={t} className="min-h-[300px] w-full flex-1" />}
                    {searchBar}
                    {tiles}
                </main>
            </div>
            {tickerBar}
        </div>
    );
}

export function TopBar({ org, lang, setLang }) {
    const logo = org.logo_url
        ? <img src={org.logo_url} alt="" className="size-11 shrink-0 rounded-full bg-white object-contain p-0.5 ring-1 ring-line sm:size-14" />
        : <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-base font-extrabold text-white sm:size-14 sm:text-lg">{initials(org.short_name || org.name)}</span>;
    return (
        <header className="relative z-10 flex items-center gap-3 border-b border-line bg-white px-4 py-2.5 sm:gap-6 sm:px-8 sm:py-3.5 xl:px-10 short:py-2.5">
            {logo}
            <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-lg font-bold leading-tight sm:truncate sm:text-2xl">{org.short_name || org.name}</p>
                {org.tagline && <p className="truncate text-sm text-ink-soft sm:text-base">{org.tagline}</p>}
            </div>
            {/* The clock is for the lobby screen; on a phone the status bar already shows the time. */}
            <div className="hidden md:block"><Clock lang={lang} inline /></div>
            <span aria-hidden="true" className="hidden h-10 w-px bg-line md:block" />
            <LanguageToggle lang={lang} setLang={setLang} />
        </header>
    );
}

const TILE = {
    // Side-by-side layout, filling the space: icon on top, name at the bottom.
    large: {
        button: 'flex-col p-6 hover:-translate-y-0.5 short:p-5',
        icon: 'size-16 short:size-14', glyph: 'size-8 short:size-7',
        body: 'mt-auto pt-5 short:pt-3',
        label: 'text-[1.3rem] @min-[15rem]:text-[1.5rem] @min-[19rem]:text-[1.75rem]',
        desc: 'text-base @min-[15rem]:text-lg',
    },
    // Stacked layout (tablets, phones): cards at their natural height.
    medium: {
        button: 'flex-col p-4 hover:-translate-y-0.5 sm:p-5',
        icon: 'size-11 sm:size-14', glyph: 'size-6 sm:size-7',
        body: 'mt-auto pt-4',
        label: 'text-[1.1rem] @min-[14rem]:text-[1.35rem]',
        desc: 'text-sm leading-snug @min-[14rem]:text-base',
    },
    // Beside a video, or when large tiles don't fit: one row each.
    compact: {
        button: 'items-center gap-4 px-5 py-4',
        icon: 'size-12', glyph: 'size-6',
        body: 'flex-1',
        label: 'text-[1.15rem] @min-[16rem]:text-[1.3rem]',
        desc: 'text-base leading-snug',
    },
};

function SectionTile({ module: m, label, description, preview: line, size = 'large', onClick }) {
    const s = TILE[size];
    return (
        <button type="button" onClick={onClick}
            className={`@container group flex size-full overflow-hidden rounded-2xl bg-white text-left shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line transition-[box-shadow,transform] duration-200 hover:shadow-[0_14px_30px_-16px_rgba(22,33,58,0.35)] hover:ring-brand/50 active:scale-[0.98] ${s.button}`}>
            <span className={`grid shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand ring-1 ring-brand/15 transition-colors group-hover:bg-brand group-hover:text-white group-active:bg-brand group-active:text-white ${s.icon}`}>
                <Icon name={m.icon} className={s.glyph} />
            </span>
            <span className={`min-w-0 ${s.body}`}>
                {/* Labels shrink with the tile, and long words wrap with a hyphen instead of being cut */}
                <span className={`line-clamp-2 font-bold leading-tight break-words hyphens-auto ${s.label}`}>{label}</span>
                {description && <span className={`mt-1 line-clamp-2 text-ink-soft ${s.desc}`}>{description}</span>}
            </span>
            {line && (
                // Fixed two-line height so names line up across a row whatever the preview length.
                <span className="mt-4 flex min-h-[4.25rem] w-full items-center gap-3 border-t border-line pt-4 text-base">
                    <span className="line-clamp-2 min-w-0 flex-1 leading-snug">{line}</span>
                    <Icon name="chevron" className="size-5 shrink-0 text-brand" />
                </span>
            )}
        </button>
    );
}

/**
 * Announcement strip. With one or two items it sits still (a scrolling loop of a
 * single line reads as a glitch); three or more scroll continuously. Phones always
 * scroll, since even one headline is wider than the screen.
 */
export function Ticker({ items, lang, label, onOpen, as = 'button' }) {
    const Root = as;
    const scroll = items.length >= 3 || window.innerWidth < 640;
    const line = (list, keyPrefix) => list.map((a, i) => (
        <span key={keyPrefix + i} className="flex items-center px-5 sm:px-8">
            <span className="mr-5 size-1.5 shrink-0 rounded-full bg-accent sm:mr-8" aria-hidden="true" />{tr(a, 'title', lang)}
        </span>
    ));
    return (
        <Root {...(as === 'button' ? { type: 'button', onClick: onOpen } : {})} className="flex w-full items-stretch overflow-hidden bg-ink text-left text-white">
            <span className="flex shrink-0 items-center gap-3 bg-accent px-4 py-3 text-lg font-bold text-ink sm:px-6 sm:py-4">
                <Icon name="megaphone" className="size-6" /><span className="sr-only sm:not-sr-only">{label}</span>
            </span>
            <span className={`relative flex-1 overflow-hidden py-3 sm:py-4 ${scroll ? '[mask-image:linear-gradient(90deg,transparent,black_4%,black_96%,transparent)]' : ''}`}>
                {scroll
                    ? <span className="animate-ticker inline-flex whitespace-nowrap text-base sm:text-xl">{line(items, 'a')}{line(items, 'b')}</span>
                    : <span className="flex whitespace-nowrap text-base sm:text-xl">{line(items, 'a')}</span>}
            </span>
        </Root>
    );
}

/** Decorative concentric arcs in the highlight color — the panel's one ornament. */
export function Arcs({ className = '-bottom-44 -right-44 size-[30rem]' }) {
    return (
        <svg aria-hidden="true" className={`pointer-events-none absolute text-accent ${className}`} viewBox="0 0 200 200" fill="none">
            {[96, 78, 60].map((r, i) => (
                <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth={i === 0 ? 1 : 0.6} opacity={0.28 - i * 0.07} />
            ))}
        </svg>
    );
}

export function Clock({ lang, compact = false, inline = false }) {
    const [now, setNow] = useState(new Date());
    useEffect(() => { const id = setInterval(() => setNow(new Date()), 10_000); return () => clearInterval(id); }, []);
    const locale = lang === 'fil' ? 'fil-PH' : 'en-PH';
    const time = new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(now);

    if (inline) {
        const date = formatDate(now.toISOString(), lang, { weekday: 'long', month: 'long', day: 'numeric' });
        return (
            <div className="text-right">
                <p className="text-[1.65rem] font-bold leading-tight tabular-nums">{time}</p>
                <p className="text-base text-ink-soft">{date}</p>
            </div>
        );
    }

    const date = formatDate(now.toISOString(), lang, compact
        ? { weekday: 'short', month: 'short', day: 'numeric' }
        : { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

    if (compact) {
        return (
            <div className="text-right">
                <p className="text-5xl font-extrabold tabular-nums tracking-tight">{time}</p>
                <p className="mt-1 text-xl text-white/80">{date}</p>
            </div>
        );
    }
    return (
        <div>
            <p className="text-7xl font-extrabold tabular-nums tracking-tight xl:text-8xl">{time}</p>
            <p className="mt-2 text-2xl text-white/80">{date}</p>
        </div>
    );
}

/** Window size, so layout fitting re-runs when the window or screen changes. */
function useViewportSize() {
    const read = () => `${window.innerWidth}x${window.innerHeight}`;
    const [size, setSize] = useState(read);
    useEffect(() => {
        const onResize = () => setSize(read());
        window.addEventListener('resize', onResize);
        return () => window.removeEventListener('resize', onResize);
    }, []);
    return size;
}
