import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import Icon from '../components/Icon';
import { fmtNum, pctChange, timeAgo } from '../lib/format';
import { useAuth } from './AdminApp';

const REFRESH_MS = 60_000;
const ACTION_LABELS = { created: 'added', updated: 'updated', deleted: 'deleted', login: 'signed in', password_changed: 'changed their password' };
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const HOURS = Array.from({ length: 12 }, (_, i) => i + 7); // 7 AM – 6 PM

function describe(action) {
    const [subject, verb] = action.split('.');
    if (subject === 'auth') return ACTION_LABELS[verb] || verb;
    if (subject === 'settings') return 'updated branding & sections';
    return `${ACTION_LABELS[verb] || verb} a ${subject.toLowerCase()}`;
}

const hourLabel = (h) => `${((h + 11) % 12) + 1} ${h < 12 ? 'AM' : 'PM'}`;
const dayLabel = (iso, opts = { weekday: 'short', month: 'short', day: 'numeric' }) =>
    new Date(`${iso}T00:00:00`).toLocaleDateString('en-PH', opts);

/** Sequential single-hue step: brand mixed into the surface, light -> dark. */
const seq = (t) => (t <= 0 ? 'var(--color-paper)' : `color-mix(in oklab, var(--color-brand) ${Math.round(18 + t * 82)}%, white)`);

export default function Dashboard() {
    const { user } = useAuth();
    const [days, setDays] = useState(14);
    const [module, setModule] = useState(null);
    const [d, setD] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const q = new URLSearchParams({ days: String(days), ...(module ? { module } : {}) });
            setD(await api(`/admin/dashboard?${q}`));
            setError('');
        } catch (e) {
            setError(e.message);
        } finally {
            setLoading(false);
        }
    }, [days, module]);

    useEffect(() => { load(); }, [load]);
    useEffect(() => {
        const id = setInterval(() => { if (document.visibilityState === 'visible') load(); }, REFRESH_MS);
        return () => clearInterval(id);
    }, [load]);

    const labels = useMemo(() => Object.fromEntries((user.modules || []).map((m) => [m.key, m])), [user]);
    const labelOf = (key) => labels[key]?.label_en || key;

    if (error && !d) return <p role="alert" className="rounded-lg bg-danger/10 px-4 py-3 text-danger">{error}</p>;
    if (!d) return <DashboardSkeleton />;

    const k = d.kpis;
    const online = d.kiosks.filter((x) => x.status === 'active' && x.online).length;
    const active = d.kiosks.filter((x) => x.status === 'active').length;

    return (
        <div className="mx-auto max-w-7xl space-y-6">
            {/* Header + filters in one row above the charts */}
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-[1.75rem] font-bold leading-tight">Dashboard</h1>
                    <p className="mt-1 flex items-center gap-2 text-ink-soft">
                        <span className={`size-2 rounded-full ${loading ? 'animate-pulse bg-accent' : 'bg-ok'}`} aria-hidden="true" />
                        Updated {new Date(d.generated_at).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })} · refreshes every minute
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    {module && (
                        <button type="button" onClick={() => setModule(null)}
                            className="inline-flex items-center gap-2 rounded-full bg-brand px-3.5 py-1.5 text-sm font-medium text-white">
                            {labelOf(module)}<span aria-hidden="true">×</span><span className="sr-only">Clear section filter</span>
                        </button>
                    )}
                    <Segmented value={days} onChange={setDays} options={[[7, '7 days'], [14, '14 days'], [30, '30 days']]} label="Date range" />
                </div>
            </div>

            {/* KPI tiles */}
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile label="Taps today" value={fmtNum(k.taps_today)} delta={pctChange(k.taps_today, k.taps_yesterday)} deltaLabel="vs yesterday" icon="chart" />
                <StatTile label={`Taps, last ${days} days`} value={fmtNum(k.taps_period)} delta={pctChange(k.taps_period, k.taps_previous_period)} deltaLabel={`vs previous ${days} days`} icon="chart" />
                <StatTile label="Kiosks online" value={`${online} of ${active}`} icon="monitor"
                    note={active && online < active ? 'Check the offline kiosk' : 'All active kiosks are reporting'} tone={active && online < active ? 'danger' : 'ok'} />
                <StatTile label="Next event" icon="calendar"
                    value={d.next_event ? dayLabel(d.next_event.starts_at.slice(0, 10), { month: 'short', day: 'numeric' }) : 'None'}
                    note={d.next_event ? d.next_event.title_en : 'Nothing scheduled'} to={labels.events?.enabled ? '/admin/events' : null} />
            </div>

            <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
                <Card title={module ? `Daily taps · ${labelOf(module)}` : 'Daily taps'}
                    subtitle={`${dayLabel(d.series[0].day, { month: 'short', day: 'numeric' })} – today`}>
                    <DailyBars series={d.series} />
                </Card>

                <Card title="Taps by section" subtitle="Select a section to filter the dashboard">
                    <SectionBars rows={d.by_module} labelOf={labelOf} selected={module} onSelect={(m) => setModule(m === module ? null : m)} />
                </Card>
            </div>

            <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
                <Card title="Busiest hours" subtitle="Plan front-desk staffing around the darker cells">
                    <Heatmap grid={d.heatmap} />
                </Card>
                <Card title="Most viewed" subtitle={module ? labelOf(module) : 'All sections'}>
                    <TopItems items={d.top_items} labelOf={labelOf} />
                </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-3">
                <Card title="Kiosks">
                    <ul className="space-y-3">
                        {!d.kiosks.length && <li className="text-ink-soft">No kiosks registered yet.</li>}
                        {d.kiosks.map((x) => <KioskRow key={x.id} kiosk={x} />)}
                    </ul>
                </Card>
                <Card title="Content on the kiosk" subtitle={d.drafts ? `${d.drafts} unpublished draft${d.drafts === 1 ? '' : 's'}` : 'Everything is published'}>
                    <ul className="grid grid-cols-2 gap-2">
                        {Object.entries(d.counts).filter(([key]) => labels[key]?.enabled).map(([key, n]) => (
                            <li key={key}>
                                <Link to={`/admin/${key}`} className="group flex items-center gap-3 rounded-lg p-2.5 hover:bg-paper">
                                    <span className="grid size-9 place-items-center rounded-lg bg-brand/10 text-brand"><Icon name={labels[key].icon} className="size-5" /></span>
                                    <span className="min-w-0">
                                        <span className="block text-lg font-bold leading-none tabular-nums">{n}</span>
                                        <span className="block truncate text-sm text-ink-soft group-hover:text-ink">{labelOf(key)}</span>
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                </Card>
                <Card title="Recent changes">
                    <ol className="relative space-y-4 border-l border-line pl-5">
                        {!d.recent_changes.length && <li className="text-ink-soft">No changes yet.</li>}
                        {d.recent_changes.map((c, i) => (
                            <li key={i} className="relative text-sm">
                                <span className="absolute -left-[1.6rem] top-1 size-2.5 rounded-full border-2 border-white bg-brand ring-1 ring-line" aria-hidden="true" />
                                <p><span className="font-medium">{c.user_name || 'Someone'}</span> {describe(c.action)}</p>
                                <p className="text-ink-soft">{timeAgo(c.created_at)}</p>
                            </li>
                        ))}
                    </ol>
                </Card>
            </div>
        </div>
    );
}

/* ---------------------------------------------------------------- pieces */

function Card({ title, subtitle, children }) {
    return (
        <section className="rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line md:p-6">
            <header className="mb-5">
                <h2 className="text-lg font-bold">{title}</h2>
                {subtitle && <p className="text-sm text-ink-soft">{subtitle}</p>}
            </header>
            {children}
        </section>
    );
}

function Segmented({ value, onChange, options, label }) {
    return (
        <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-white p-1 ring-1 ring-line">
            {options.map(([v, text]) => (
                <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)}
                    className={`rounded-lg px-3.5 py-1.5 text-sm font-medium transition-colors ${value === v ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}>
                    {text}
                </button>
            ))}
        </div>
    );
}

function StatTile({ label, value, delta, deltaLabel, note, icon, tone, to }) {
    const body = (
        <>
            <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-ink-soft">{label}</p>
                <span className="grid size-9 place-items-center rounded-xl bg-brand/10 text-brand"><Icon name={icon} className="size-5" /></span>
            </div>
            <p className="mt-3 text-[2rem] font-extrabold leading-none tabular-nums">{value}</p>
            {delta !== undefined && (
                <p className="mt-2 text-sm text-ink-soft">
                    {delta === null ? 'No earlier data to compare'
                        : (
                            <>
                                <span className={`font-bold ${delta >= 0 ? 'text-ok' : 'text-danger'}`}>{delta >= 0 ? '▲' : '▼'} {Math.abs(delta)}%</span>{' '}{deltaLabel}
                            </>
                        )}
                </p>
            )}
            {note && <p className={`mt-2 truncate text-sm ${tone === 'danger' ? 'font-medium text-danger' : 'text-ink-soft'}`}>{note}</p>}
        </>
    );
    const cls = 'block rounded-2xl bg-white p-5 shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line';
    return to ? <Link to={to} className={`${cls} hover:ring-brand`}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Hover tooltip anchored inside a relative container. */
function useTooltip() {
    const [tip, setTip] = useState(null);
    const ref = useRef(null);
    const show = (e, content) => {
        const box = ref.current.getBoundingClientRect();
        const target = e.currentTarget.getBoundingClientRect();
        setTip({ x: target.left - box.left + target.width / 2, y: target.top - box.top, content });
    };
    const node = tip && (
        <div role="tooltip" className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-sm text-white shadow-lg"
            style={{ left: tip.x, top: tip.y - 8 }}>
            {tip.content}
        </div>
    );
    return { ref, show, hide: () => setTip(null), node };
}

function DailyBars({ series }) {
    const [asTable, setAsTable] = useState(false);
    const { ref, show, hide, node } = useTooltip();
    const max = Math.max(1, ...series.map((s) => s.views));
    const step = niceStep(max);
    const top = Math.ceil(max / step) * step;
    const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
    const labelEvery = series.length > 14 ? 5 : series.length > 7 ? 2 : 1;

    if (asTable) {
        return (
            <>
                <div className="max-h-72 overflow-y-auto">
                    <table className="w-full text-sm">
                        <thead className="sticky top-0 bg-white text-left text-ink-soft"><tr><th className="py-1.5 font-medium">Date</th><th className="py-1.5 text-right font-medium">Taps</th></tr></thead>
                        <tbody className="divide-y divide-line">
                            {[...series].reverse().map((s) => <tr key={s.day}><td className="py-1.5">{dayLabel(s.day)}</td><td className="py-1.5 text-right tabular-nums">{s.views}</td></tr>)}
                        </tbody>
                    </table>
                </div>
                <button type="button" onClick={() => setAsTable(false)} className="mt-3 text-sm font-medium text-brand hover:underline">Show chart</button>
            </>
        );
    }

    return (
        <>
            <div ref={ref} className="relative pt-3">
                <div className="grid grid-cols-[2.25rem_1fr] gap-2">
                    {/* y axis */}
                    <div className="relative h-64 text-right text-xs text-ink-soft tabular-nums">
                        {ticks.map((t) => <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / top) * 100}%` }}>{t}</span>)}
                    </div>
                    <div className="relative h-64">
                        {ticks.map((t) => <div key={t} className="absolute inset-x-0 border-t border-line/70" style={{ bottom: `${(t / top) * 100}%` }} />)}
                        <div className="absolute inset-0 flex items-end gap-[2px]" onMouseLeave={hide}>
                            {series.map((s, i) => {
                                const isToday = i === series.length - 1;
                                const weekend = [0, 6].includes(new Date(`${s.day}T00:00:00`).getDay());
                                return (
                                    // Hit target is the full column, larger than the bar itself.
                                    <button key={s.day} type="button" className="group relative flex h-full flex-1 items-end justify-center focus:outline-none"
                                        aria-label={`${dayLabel(s.day)}: ${s.views} taps`}
                                        onMouseEnter={(e) => show(e, <><span className="font-bold tabular-nums">{s.views}</span> taps · {dayLabel(s.day)}</>)}
                                        onFocus={(e) => show(e, <><span className="font-bold tabular-nums">{s.views}</span> taps · {dayLabel(s.day)}</>)}
                                        onBlur={hide}>
                                        <span className={`w-full max-w-9 rounded-t-[4px] transition-colors ${isToday ? 'bg-brand' : weekend ? 'bg-brand/35' : 'bg-brand/70'} group-hover:bg-brand group-focus-visible:bg-brand`}
                                            style={{ height: `${(s.views / top) * 100}%`, minHeight: s.views ? 3 : 0 }} />
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                    {/* x axis */}
                    <span />
                    <div className="flex gap-[2px] text-xs text-ink-soft">
                        {series.map((s, i) => (
                            <span key={s.day} className="flex-1 whitespace-nowrap text-center">
                                {i === series.length - 1 ? 'Today' : i % labelEvery === 0 ? dayLabel(s.day, { month: 'short', day: 'numeric' }) : ''}
                            </span>
                        ))}
                    </div>
                </div>
                {node}
            </div>
            <div className="mt-4 flex items-center justify-between text-sm text-ink-soft">
                <span className="flex items-center gap-4">
                    <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand/70" />Weekday</span>
                    <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-brand/35" />Weekend</span>
                </span>
                <button type="button" onClick={() => setAsTable(true)} className="font-medium text-brand hover:underline">View as table</button>
            </div>
        </>
    );
}

function niceStep(max) {
    const rough = max / 4;
    const pow = 10 ** Math.floor(Math.log10(rough || 1));
    return [1, 2, 5, 10].map((m) => m * pow).find((s) => s >= rough) || pow;
}

function SectionBars({ rows, labelOf, selected, onSelect }) {
    const total = rows.reduce((a, r) => a + r.views, 0);
    const max = Math.max(1, ...rows.map((r) => r.views));
    if (!rows.length) return <p className="text-ink-soft">No visitor taps in this period.</p>;
    return (
        <ul className="space-y-1">
            {rows.map((r) => {
                const on = selected === r.module;
                const dim = selected && !on;
                return (
                    <li key={r.module}>
                        <button type="button" aria-pressed={on} onClick={() => onSelect(r.module)}
                            className={`w-full rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-paper ${on ? 'bg-paper ring-1 ring-brand' : ''}`}>
                            <span className="flex items-baseline justify-between gap-3 text-sm">
                                <span className={`font-medium ${dim ? 'text-ink-soft' : ''}`}>{labelOf(r.module)}</span>
                                <span className="tabular-nums text-ink-soft">{fmtNum(r.views)} · {Math.round((r.views / total) * 100)}%</span>
                            </span>
                            <span className="mt-1.5 block h-2 rounded-full bg-paper">
                                <span className={`block h-full rounded-full ${dim ? 'bg-brand/25' : 'bg-brand'}`} style={{ width: `${(r.views / max) * 100}%` }} />
                            </span>
                        </button>
                    </li>
                );
            })}
        </ul>
    );
}

function Heatmap({ grid }) {
    const { ref, show, hide, node } = useTooltip();
    const max = Math.max(1, ...grid.flatMap((row) => HOURS.map((h) => row[h])));
    let peak = { v: 0 };
    grid.forEach((row, wd) => HOURS.forEach((h) => { if (row[h] > peak.v) peak = { v: row[h], wd, h }; }));

    return (
        <div ref={ref} className="relative">
            <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] table-fixed border-separate border-spacing-[3px] text-xs" onMouseLeave={hide}>
                    <thead>
                        <tr>
                            <th className="w-11" />
                            {HOURS.map((h) => <th key={h} className="pb-1 font-normal text-ink-soft">{h % 2 ? '' : hourLabel(h)}</th>)}
                        </tr>
                    </thead>
                    <tbody>
                        {grid.map((row, wd) => (
                            <tr key={wd}>
                                <th className="pr-2 text-right font-normal text-ink-soft">{WEEKDAYS[wd]}</th>
                                {HOURS.map((h) => {
                                    const v = row[h];
                                    const text = <><span className="font-bold tabular-nums">{v}</span> taps · {WEEKDAYS[wd]} {hourLabel(h)}–{hourLabel(h + 1)}</>;
                                    return (
                                        <td key={h} className="p-0">
                                            <button type="button" aria-label={`${WEEKDAYS[wd]} ${hourLabel(h)}: ${v} taps`}
                                                onMouseEnter={(e) => show(e, text)} onFocus={(e) => show(e, text)} onBlur={hide}
                                                className="block h-8 w-full rounded-[4px] ring-brand hover:ring-2 focus-visible:ring-2"
                                                style={{ background: seq(v / max) }} />
                                        </td>
                                    );
                                })}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
            {node}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-ink-soft">
                <p>{peak.v ? <>Busiest: <span className="font-medium text-ink">{WEEKDAYS[peak.wd]} around {hourLabel(peak.h)}</span></> : 'No taps yet in this period.'}</p>
                <span className="flex items-center gap-2" aria-hidden="true">
                    Fewer
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => <span key={t} className="size-3.5 rounded-[3px] ring-1 ring-line/60" style={{ background: seq(t) }} />)}
                    More
                </span>
            </div>
        </div>
    );
}

function TopItems({ items, labelOf }) {
    if (!items.length) return <p className="text-ink-soft">No individual items were opened in this period. Try a longer range or another section.</p>;
    const max = items[0].views;
    return (
        <ol className="space-y-3.5">
            {items.map((t, i) => (
                <li key={i}>
                    <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="min-w-0 truncate font-medium">{t.item_title}</span>
                        <span className="shrink-0 tabular-nums text-ink-soft">{fmtNum(t.views)}</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                        <span className="h-1.5 flex-1 rounded-full bg-paper"><span className="block h-full rounded-full bg-brand/70" style={{ width: `${(t.views / max) * 100}%` }} /></span>
                        <span className="w-24 shrink-0 truncate text-right text-xs text-ink-soft">{labelOf(t.module)}</span>
                    </div>
                </li>
            ))}
        </ol>
    );
}

function KioskRow({ kiosk: x }) {
    const state = x.status !== 'active' ? 'off' : x.online ? 'on' : 'down';
    const badge = {
        on: ['bg-ok/10 text-ok', 'Online'],
        down: ['bg-danger/10 text-danger', 'Offline'],
        off: ['bg-paper text-ink-soft', 'Turned off'],
    }[state];
    return (
        <li className="rounded-xl p-3 ring-1 ring-line">
            <div className="flex items-center justify-between gap-3">
                <p className="font-bold">{x.name}</p>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${badge[0]}`}>
                    <span className={`size-1.5 rounded-full bg-current ${state === 'on' ? 'animate-pulse' : ''}`} />{badge[1]}
                </span>
            </div>
            <p className="mt-0.5 text-sm text-ink-soft">{x.location || x.kiosk_code}</p>
            <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-ink-soft"><span className="font-bold text-ink tabular-nums">{x.taps_today}</span> taps today · seen {timeAgo(x.last_seen_at)}</span>
                <a href={`/kiosk/${x.kiosk_code}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-medium text-brand hover:underline">
                    Open<Icon name="external" className="size-4" />
                </a>
            </div>
        </li>
    );
}

function DashboardSkeleton() {
    return (
        <div className="mx-auto max-w-7xl animate-pulse space-y-6" aria-busy="true" aria-label="Loading dashboard">
            <div className="h-9 w-48 rounded-lg bg-line/60" />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <div key={i} className="h-36 rounded-2xl bg-line/50" />)}</div>
            <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]"><div className="h-80 rounded-2xl bg-line/50" /><div className="h-80 rounded-2xl bg-line/50" /></div>
        </div>
    );
}
