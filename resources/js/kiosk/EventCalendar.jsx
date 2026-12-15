import React, { useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { formatDate, tr } from '../lib/i18n';

/*
 * Events as a month calendar (like the office's Google Calendar, in the kiosk's
 * own design): month grid with each day's activities, a panel listing the chosen
 * day, and "Coming up" underneath. Past months stay browsable (6 months back).
 */

const pad = (n) => String(n).padStart(2, '0');
const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const locale = (lang) => (lang === 'fil' ? 'fil-PH' : 'en-PH');

/** All-day events are stored as 00:00 → 23:59 (from Google) or with no time given. */
export const isAllDay = (e) => {
    const s = new Date(e.starts_at);
    if (s.getHours() !== 0 || s.getMinutes() !== 0) return false;
    if (!e.ends_at) return true;
    const end = new Date(e.ends_at);
    return end.getHours() === 23 && end.getMinutes() === 59;
};

/** Every calendar day an event covers (multi-day events appear on each day, up to 31). */
function daysOf(e) {
    const s = startOfDay(new Date(e.starts_at));
    const end = e.ends_at ? startOfDay(new Date(e.ends_at)) : s;
    const out = [];
    for (let d = new Date(s); d <= end && out.length < 31; d.setDate(d.getDate() + 1)) out.push(keyOf(d));
    return out;
}

export function eventTime(e, lang, t) {
    if (isAllDay(e)) {
        const sameDay = !e.ends_at || keyOf(new Date(e.starts_at)) === keyOf(new Date(e.ends_at));
        return sameDay ? t.calAllDay : `${formatDate(e.starts_at, lang, { month: 'short', day: 'numeric' })} – ${formatDate(e.ends_at, lang, { month: 'short', day: 'numeric' })}`;
    }
    return formatDate(e.starts_at, lang, { hour: 'numeric', minute: '2-digit' });
}

export default function EventCalendar({ upcoming, past, lang, t, onSelect }) {
    const today = startOfDay(new Date());
    const all = useMemo(() => {
        const seen = new Set();
        return [...past, ...upcoming].filter((e) => !seen.has(e.id) && seen.add(e.id))
            .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    }, [upcoming, past]);
    const byDay = useMemo(() => {
        const m = new Map();
        for (const e of all) for (const k of daysOf(e)) (m.get(k) || m.set(k, []).get(k)).push(e);
        return m;
    }, [all]);

    const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
    const [day, setDay] = useState(() => keyOf(today));

    const go = (delta) => {
        const m = new Date(month.getFullYear(), month.getMonth() + delta, 1);
        setMonth(m);
        // Pick the first day with activities in that month (or the 1st), so the panel isn't empty.
        const first = [...byDay.keys()].sort().find((k) => k.startsWith(`${m.getFullYear()}-${pad(m.getMonth() + 1)}`));
        setDay(m.getMonth() === today.getMonth() && m.getFullYear() === today.getFullYear() ? keyOf(today) : first || keyOf(m));
    };
    const jumpTo = (iso) => {
        const d = new Date(iso);
        setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
        setDay(keyOf(d));
    };

    // 6 weeks starting on the Sunday on/before the 1st.
    const gridStart = new Date(month);
    gridStart.setDate(1 - month.getDay());
    const cells = Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i));
    const weekdays = cells.slice(0, 7).map((d) => new Intl.DateTimeFormat(locale(lang), { weekday: 'short' }).format(d));
    const monthTitle = new Intl.DateTimeFormat(locale(lang), { month: 'long', year: 'numeric' }).format(month);
    const isThisMonth = month.getFullYear() === today.getFullYear() && month.getMonth() === today.getMonth();

    const dayEvents = byDay.get(day) || [];
    const [y, mo, da] = day.split('-').map(Number);
    const dayTitle = new Intl.DateTimeFormat(locale(lang), { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(y, mo - 1, da));
    const lastPast = past.length ? past[past.length - 1] : null;

    return (
        <div className="space-y-6">
            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_26rem]">
                {/* Month grid */}
                <section className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line">
                    <header className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
                        <h2 className="mr-auto text-2xl font-bold capitalize sm:text-[1.75rem]">{monthTitle}</h2>
                        {!isThisMonth && (
                            <button type="button" onClick={() => { setMonth(new Date(today.getFullYear(), today.getMonth(), 1)); setDay(keyOf(today)); }}
                                className="min-h-12 rounded-xl px-4 text-lg font-bold text-brand ring-1 ring-brand/30 hover:bg-brand/5">{t.calToday}</button>
                        )}
                        <button type="button" onClick={() => go(-1)} aria-label={t.calPrev} className="grid size-12 place-items-center rounded-xl text-brand ring-1 ring-line hover:bg-paper">
                            <Icon name="chevron" className="size-6 rotate-180" />
                        </button>
                        <button type="button" onClick={() => go(1)} aria-label={t.calNext} className="grid size-12 place-items-center rounded-xl text-brand ring-1 ring-line hover:bg-paper">
                            <Icon name="chevron" className="size-6" />
                        </button>
                    </header>
                    <div className="grid grid-cols-7 border-b border-line bg-paper/60 text-center text-sm font-bold uppercase text-ink-soft">
                        {weekdays.map((w) => <span key={w} className="py-2">{w}</span>)}
                    </div>
                    <div className="grid grid-cols-7">
                        {cells.map((d) => {
                            const k = keyOf(d);
                            const evs = byDay.get(k) || [];
                            const inMonth = d.getMonth() === month.getMonth();
                            const isToday = k === keyOf(today);
                            const chosen = k === day;
                            return (
                                <button key={k} type="button" onClick={() => setDay(k)} aria-pressed={chosen}
                                    aria-label={`${new Intl.DateTimeFormat(locale(lang), { dateStyle: 'full' }).format(d)}${evs.length ? `, ${evs.length}` : ''}`}
                                    className={`relative flex min-h-[4.5rem] flex-col items-stretch gap-1 border-b border-r border-line p-1.5 text-left transition-colors sm:min-h-[6.25rem] sm:p-2 [&:nth-child(7n)]:border-r-0
                                        ${chosen ? 'bg-brand/[0.07] ring-2 ring-inset ring-brand' : 'hover:bg-paper'} ${inMonth ? '' : 'bg-paper/40'}`}>
                                    <span className={`grid size-8 place-items-center rounded-full text-base font-bold tabular-nums ${isToday ? 'bg-accent text-ink' : inMonth ? 'text-ink' : 'text-ink-soft/50'}`}>{d.getDate()}</span>
                                    {/* Chips on wide screens, dots on small ones */}
                                    <span className="hidden min-w-0 flex-col gap-1 sm:flex">
                                        {evs.slice(0, 2).map((e) => (
                                            <span key={e.id} className={`truncate rounded-md px-1.5 py-0.5 text-[0.8rem] font-semibold leading-tight ${inMonth ? 'bg-brand text-white' : 'bg-brand/40 text-white'}`}>{tr(e, 'title', lang)}</span>
                                        ))}
                                        {evs.length > 2 && <span className="px-1 text-[0.8rem] font-bold text-brand">+{evs.length - 2} {t.calMore}</span>}
                                    </span>
                                    {evs.length > 0 && <span className="flex gap-1 px-1 sm:hidden">{evs.slice(0, 3).map((e) => <span key={e.id} className="size-1.5 rounded-full bg-brand" />)}</span>}
                                </button>
                            );
                        })}
                    </div>
                </section>

                {/* Chosen day */}
                <section className="rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line sm:p-5 xl:sticky xl:top-0">
                    <h3 className="text-xl font-bold capitalize">{dayTitle}</h3>
                    {dayEvents.length === 0
                        ? <p className="mt-3 text-lg text-ink-soft">{t.calNone}</p>
                        : <EventRows events={dayEvents} lang={lang} t={t} onSelect={onSelect} />}
                </section>
            </div>

            {/* Coming up */}
            <section>
                <h3 className="mb-3 text-2xl font-bold">{t.calUpcoming}</h3>
                {upcoming.length
                    ? <EventRows events={upcoming.slice(0, 8)} lang={lang} t={t} onSelect={onSelect} withDate />
                    : (
                        <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-line">
                            <span className="grid size-12 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name="calendar" className="size-6" /></span>
                            <p className="mr-auto text-lg text-ink-soft">{t.calNoUpcoming}</p>
                            {lastPast && (
                                <button type="button" onClick={() => jumpTo(lastPast.starts_at)}
                                    className="min-h-12 rounded-xl bg-brand px-5 text-lg font-bold text-white">{t.calSeeRecent}</button>
                            )}
                        </div>
                    )}
            </section>
        </div>
    );
}

function EventRows({ events, lang, t, onSelect, withDate = false }) {
    return (
        <ul className="mt-3 space-y-2">
            {events.map((e) => (
                <li key={e.id}>
                    <button type="button" onClick={() => onSelect(e.id)}
                        className="group flex min-h-16 w-full items-center gap-4 rounded-xl bg-paper/50 px-4 py-3 text-left ring-1 ring-line transition-colors hover:bg-brand/[0.05] hover:ring-brand/40">
                        {withDate && (
                            <span className="flex w-16 shrink-0 flex-col items-center rounded-lg bg-brand py-1.5 text-white">
                                <span className="text-xs font-bold uppercase text-accent">{formatDate(e.starts_at, lang, { month: 'short' })}</span>
                                <span className="text-2xl font-extrabold leading-none tabular-nums">{formatDate(e.starts_at, lang, { day: 'numeric' })}</span>
                            </span>
                        )}
                        <span className="min-w-0 flex-1">
                            <span className="block text-lg font-bold leading-snug">{tr(e, 'title', lang)}</span>
                            <span className="mt-0.5 flex flex-wrap gap-x-4 text-base text-ink-soft">
                                <span className="flex items-center gap-1.5"><Icon name="clock" className="size-4" />{eventTime(e, lang, t)}</span>
                                {e.venue && <span className="flex min-w-0 items-center gap-1.5"><Icon name="pin" className="size-4 shrink-0" /><span className="truncate">{e.venue}</span></span>}
                            </span>
                        </span>
                        <Icon name="chevron" className="size-5 shrink-0 text-ink-soft/60 group-hover:text-brand" />
                    </button>
                </li>
            ))}
        </ul>
    );
}
