import React, { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { formatDate, tr, trList } from '../lib/i18n';
import { TopBar, describe } from './Home';
import OnlineLinkCard from './OnlineLinkCard';
import OrgChart from './OrgChart';
import EventCalendar, { isAllDay } from './EventCalendar';

const titleOf = (item, lang) => tr(item, 'title', lang) || tr(item, 'name', lang) || tr(item, 'question', lang);
const labelOf = (m, lang) => (m ? (lang === 'fil' ? m.label_fil || m.label_en : m.label_en) : '');

const brandPanel = {
    background: 'linear-gradient(160deg, var(--color-brand) 0%, color-mix(in oklab, var(--color-brand) 70%, black) 100%)',
};

/** Shared top of every inner screen: the home screen's top bar, then Back · path · Home. */
export function ScreenHeader({ org, title, icon, lang, setLang, t, onBack, goHome }) {
    return (
        <div className="shrink-0">
            {org && <TopBar org={org} lang={lang} setLang={setLang} />}
            <nav aria-label="Navigation" className="flex items-center gap-3 border-b border-line bg-paper px-4 py-2.5 sm:gap-5 sm:px-8 sm:py-3.5 xl:px-10">
                <button type="button" onClick={onBack}
                    className="flex min-h-12 shrink-0 items-center gap-1.5 rounded-xl bg-white pl-3 pr-4 text-lg font-bold shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line transition-colors hover:ring-brand/50 active:bg-paper sm:min-h-14 sm:gap-2 sm:pl-4 sm:pr-6 sm:text-xl">
                    <Icon name="back" className="size-6" />{t.back}
                </button>
                <div className="flex min-w-0 flex-1 items-center gap-2 text-lg sm:gap-3 sm:text-xl">
                    <button type="button" onClick={goHome} className="hidden shrink-0 text-ink-soft hover:text-brand md:block">{t.home}</button>
                    <Icon name="chevron" className="hidden size-5 shrink-0 text-ink-soft/60 md:block" />
                    {icon && <Icon name={icon} className="hidden size-6 shrink-0 text-brand sm:block" />}
                    <h1 className="truncate font-bold text-ink">{title}</h1>
                </div>
                <button type="button" onClick={goHome} aria-label={t.home}
                    className="grid min-h-12 shrink-0 place-items-center rounded-xl bg-brand px-3 text-lg font-bold text-white shadow-[0_6px_16px_-8px_var(--color-brand)] sm:flex sm:min-h-14 sm:items-center sm:gap-2 sm:pl-4 sm:pr-5">
                    <Icon name="home" className="size-6" /><span className="hidden sm:inline">{t.home}</span>
                </button>
            </nav>
        </div>
    );
}

/** Section name, short description and how many items it holds, on the brand gradient. */
function SectionIntro({ module, lang, t, count, className = '' }) {
    return (
        <div className={`relative overflow-hidden rounded-2xl p-5 text-white sm:p-6 ${className}`} style={brandPanel}>
            <div className="flex items-center gap-4">
                <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-white text-brand">
                    <Icon name={module?.icon || 'file'} className="size-7" />
                </span>
                <div className="min-w-0">
                    <p className="text-xl font-bold leading-tight sm:text-2xl">{labelOf(module, lang)}</p>
                    <p className="mt-0.5 text-base text-white/75 sm:text-lg">{describe(module || {}, lang)}</p>
                </div>
            </div>
            {count > 0 && <p className="mt-4 inline-flex rounded-full bg-white/15 px-3 py-1 text-base font-bold tabular-nums">{t.count(count, module?.key)}</p>}
        </div>
    );
}

export default function ModuleScreen({ data, lang, setLang, t, goHome, moduleKey, initialItemId, openModule, logView }) {
    const module = data.modules.find((m) => m.key === moduleKey);
    const label = labelOf(module, lang);
    // Events: upcoming plus the last 6 months, so past activities on the calendar can be opened too.
    const items = moduleKey === 'events' ? [...(data.events || []), ...(data.events_past || [])] : data[moduleKey] || [];
    const [selectedId, setSelectedId] = useState(initialItemId ?? null);
    const detailRef = useRef(null);

    const selected = items.find((i) => i.id === selectedId) || null;

    useEffect(() => {
        if (selected) {
            logView(moduleKey, selected);
            detailRef.current?.scrollTo?.({ top: 0 });
        }
    }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

    const header = (
        <ScreenHeader org={data.organization} title={label} icon={module?.icon} lang={lang} setLang={setLang} t={t} goHome={goHome}
            onBack={() => (selected && moduleKey !== 'faqs' && moduleKey !== 'orgchart' ? setSelectedId(null) : goHome())} />
    );

    const shell = (children) => <div className="flex h-dvh flex-col overflow-hidden">{header}{children}</div>;

    if (moduleKey === 'events') {
        // Month calendar; it stays mounted (hidden) while an event is open, so Back returns to the same month.
        return shell(
            <>
                <div className={`min-h-0 flex-1 overflow-y-auto [scrollbar-width:none] ${selected ? 'hidden' : ''}`}>
                    <div className="mx-auto max-w-[110rem] space-y-5 px-4 py-5 sm:space-y-6 sm:px-8 sm:py-8">
                        <SectionIntro module={module} lang={lang} t={t} count={(data.events || []).length} />
                        <EventCalendar upcoming={data.events || []} past={data.events_past || []} lang={lang} t={t} onSelect={setSelectedId} />
                    </div>
                </div>
                {selected && (
                    <div ref={detailRef} className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
                        <div key={selected.id} className="animate-rise mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-10 lg:px-12">
                            <EventDetail item={selected} lang={lang} t={t} />
                        </div>
                    </div>
                )}
            </>,
        );
    }

    if (!items.length) {
        return shell(
            <div className="grid flex-1 place-items-center p-10">
                <div className="max-w-md text-center">
                    <span className="mx-auto grid size-20 place-items-center rounded-2xl bg-brand/[0.08] text-brand"><Icon name={module?.icon || 'info'} className="size-10" /></span>
                    <p className="mt-6 text-2xl text-ink-soft">{t.empty}</p>
                </div>
            </div>,
        );
    }

    if (moduleKey === 'orgchart') {
        return shell(
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
                <OrgChart units={items} org={data.organization} lang={lang} t={t} title={label} highlightId={selectedId} />
            </div>,
        );
    }

    if (moduleKey === 'faqs') {
        return shell(
            <div className="min-h-0 flex-1 overflow-y-auto [scrollbar-width:none]">
                <div className="mx-auto max-w-5xl space-y-5 px-4 py-5 sm:space-y-6 sm:px-8 sm:py-8">
                    <SectionIntro module={module} lang={lang} t={t} count={items.length} />
                    <Faqs items={items} lang={lang} openId={selectedId} setOpenId={setSelectedId} />
                </div>
            </div>,
        );
    }

    // Master/detail for announcements, services, offices, pages and custom sections.
    return shell(
        <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(360px,36%)_1fr]">
            <aside className={`min-h-0 flex-col border-r border-line bg-white ${selected ? 'hidden lg:flex' : 'flex'}`}>
                <div className="min-h-0 flex-1 overflow-y-auto p-3 [scrollbar-width:none] sm:p-5">
                    <SectionIntro module={module} lang={lang} t={t} count={items.length} className="mb-4" />
                    <ul className="space-y-2">
                        {items.map((item) => {
                            const active = item.id === selectedId;
                            return (
                                <li key={item.id}>
                                    <button type="button" onClick={() => setSelectedId(item.id)} aria-current={active ? 'true' : undefined}
                                        className={`relative flex min-h-20 w-full items-center gap-4 rounded-xl px-4 py-4 text-left transition-colors active:bg-paper sm:px-5 ${active ? 'bg-brand/[0.07] ring-1 ring-brand/30' : 'hover:bg-paper'}`}>
                                        {active && <span aria-hidden="true" className="absolute inset-y-3 left-0 w-1.5 rounded-r-full bg-accent" />}
                                        <span className="min-w-0 flex-1">
                                            <span className={`block text-[1.15rem] font-bold leading-snug sm:text-[1.3rem] ${active ? 'text-brand' : ''}`}>{titleOf(item, lang)}</span>
                                            <RowMeta moduleKey={moduleKey} item={item} data={data} lang={lang} t={t} />
                                        </span>
                                        <Icon name="chevron" className={`size-6 shrink-0 ${active ? 'text-brand' : 'text-ink-soft/60'}`} />
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            </aside>

            <div ref={detailRef} className={`min-h-0 overflow-y-auto bg-paper [scrollbar-width:none] ${selected ? '' : 'hidden lg:block'}`}>
                {selected ? (
                    <div key={selected.id} className="animate-rise mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-10 lg:px-12">
                        {moduleKey === 'services' && <ServiceDetail item={selected} data={data} lang={lang} t={t} openModule={openModule} />}
                        {moduleKey === 'offices' && <OfficeDetail item={selected} data={data} lang={lang} t={t} openModule={openModule} />}
                        {(moduleKey === 'announcements' || moduleKey === 'pages' || moduleKey.startsWith('custom:')) && <ArticleDetail item={selected} lang={lang} t={t} kind={moduleKey} />}
                    </div>
                ) : (
                    <div className="grid h-full place-items-center p-12">
                        <div className="max-w-sm text-center">
                            <span className="mx-auto grid size-20 place-items-center rounded-2xl bg-white text-brand ring-1 ring-line"><Icon name={module?.icon || 'info'} className="size-10" /></span>
                            <p className="mt-6 text-2xl leading-snug text-ink-soft">{t.pickOne}</p>
                        </div>
                    </div>
                )}
            </div>
        </div>,
    );
}

/* ---- Small shared pieces ------------------------------------------------- */
function Chip({ children, tone = 'plain', icon }) {
    const tones = {
        plain: 'bg-paper text-ink-soft ring-line',
        brand: 'bg-brand/[0.08] text-brand ring-brand/20',
        accent: 'bg-accent text-ink ring-accent',
    };
    return (
        <span className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-0.5 text-[0.95rem] font-bold ring-1 ${tones[tone]}`}>
            {icon && <Icon name={icon} className="size-4" />}{children}
        </span>
    );
}

function RowMeta({ moduleKey, item, data, lang, t }) {
    if (moduleKey === 'services') {
        const office = data.offices?.find((o) => o.id === item.office_id);
        if (!office && !item.online_url) return null;
        return (
            <span className="mt-2 flex flex-wrap items-center gap-2">
                {office && <Chip>{office.acronym || tr(office, 'name', lang)}</Chip>}
                {item.online_url && <Chip tone="brand" icon="globe">{t.online}</Chip>}
            </span>
        );
    }
    let text = '';
    if (moduleKey === 'offices') text = item.location;
    else if (moduleKey === 'announcements') text = formatDate(item.created_at || item.starts_at, lang);
    if (item.online_url) {
        return (
            <span className="mt-1.5 flex flex-wrap items-center gap-2 text-lg text-ink-soft">
                {text}<Chip tone="brand" icon="globe">{t.online}</Chip>
            </span>
        );
    }
    return text ? <span className="mt-1 block text-lg text-ink-soft">{text}</span> : null;
}

function Paragraphs({ text, className = '' }) {
    if (!text) return null;
    return <div className={`whitespace-pre-line text-lg leading-relaxed sm:text-xl ${className}`}>{text}</div>;
}

function DetailTitle({ chips, title, lead }) {
    return (
        <header>
            {chips && <div className="mb-4 flex flex-wrap items-center gap-2">{chips}</div>}
            <h2 className="text-[1.85rem] font-bold leading-[1.15] sm:text-[2.6rem] sm:leading-[1.12]">{title}</h2>
            {lead && <Paragraphs text={lead} className="mt-4 max-w-[62ch] text-ink-soft" />}
        </header>
    );
}

function Card({ children, className = '' }) {
    return <section className={`rounded-2xl bg-white shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line ${className}`}>{children}</section>;
}

function SectionTitle({ children, aside }) {
    return (
        <div className="flex items-baseline justify-between gap-4">
            <h3 className="text-xl font-bold sm:text-2xl">{children}</h3>
            {aside}
        </div>
    );
}

/* ---- Services: where to go, online link, checklist, steps ---------------- */
function ServiceDetail({ item, data, lang, t, openModule }) {
    const office = data.offices?.find((o) => o.id === item.office_id);
    const requirements = trList(item, 'requirements', lang);
    const steps = trList(item, 'steps', lang);
    const [ticked, setTicked] = useState({});
    const done = requirements.filter((_, i) => ticked[i]).length;
    const facts = [['wallet', t.fee, tr(item, 'fee', lang)], ['clock', t.processingTime, tr(item, 'processing_time', lang)], ['users', t.whoMayAvail, tr(item, 'who_may_avail', lang)]]
        .filter(([, , v]) => v);

    return (
        <article className="space-y-6 sm:space-y-8">
            <DetailTitle title={tr(item, 'title', lang)} lead={tr(item, 'description', lang)}
                chips={(office || item.online_url) && (
                    <>
                        {office && <Chip tone="accent">{office.acronym || tr(office, 'name', lang)}</Chip>}
                        {item.online_url && <Chip tone="brand" icon="globe">{t.online}</Chip>}
                    </>
                )} />

            {facts.length > 0 && (
                <dl className={`grid gap-4 ${facts.length === 3 ? 'sm:grid-cols-3' : facts.length === 2 ? 'sm:grid-cols-2' : ''}`}>
                    {facts.map(([icon, k, v]) => (
                        <Card key={k} className="flex gap-4 p-5">
                            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name={icon} className="size-6" /></span>
                            <div className="min-w-0">
                                <dt className="text-base text-ink-soft">{k}</dt>
                                <dd className="mt-0.5 text-xl font-bold leading-snug">{v}</dd>
                            </div>
                        </Card>
                    ))}
                </dl>
            )}

            {office && <WhereToGo office={office} lang={lang} t={t} onOpen={() => openModule('offices', office.id)} />}

            <OnlineLinkCard service={item} lang={lang} t={t} />

            {requirements.length > 0 && (
                <section>
                    <SectionTitle aside={<span className={`text-lg font-bold tabular-nums ${done === requirements.length ? 'text-ok' : 'text-ink-soft'}`}>{t.ready(done, requirements.length)}</span>}>
                        {t.requirements}
                    </SectionTitle>
                    <p className="mt-1 text-lg text-ink-soft">{t.tickHint}</p>
                    <div className="mt-4 h-2 overflow-hidden rounded-full bg-line/70" aria-hidden="true">
                        <div className="h-full rounded-full bg-ok transition-[width] duration-300" style={{ width: `${(done / requirements.length) * 100}%` }} />
                    </div>
                    <ul className="mt-5 space-y-3">
                        {requirements.map((req, i) => {
                            const on = !!ticked[i];
                            return (
                                <li key={i}>
                                    <button type="button" aria-pressed={on} onClick={() => setTicked((s) => ({ ...s, [i]: !s[i] }))}
                                        className={`flex min-h-[4.5rem] w-full items-center gap-4 rounded-2xl px-4 py-4 text-left text-lg sm:gap-5 sm:px-5 sm:text-xl ring-1 transition-colors ${on ? 'bg-ok/[0.07] ring-ok/40' : 'bg-white ring-line shadow-[0_1px_2px_rgba(22,33,58,0.06)] hover:ring-brand/40'}`}>
                                        <span className={`grid size-10 shrink-0 place-items-center rounded-xl border-2 transition-colors ${on ? 'border-ok bg-ok text-white' : 'border-ink-soft/40 bg-white'}`}>
                                            {on && <Icon name="check" className="size-6" strokeWidth={3} />}
                                        </span>
                                        <span className={on ? 'text-ink-soft line-through decoration-2' : ''}>{req}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}

            {steps.length > 0 && (
                <section>
                    <SectionTitle>{t.steps}</SectionTitle>
                    <ol className="mt-5">
                        {steps.map((step, i) => (
                            <li key={i} className="relative flex gap-3 pb-5 last:pb-0 sm:gap-5 sm:pb-6">
                                {i < steps.length - 1 && <span aria-hidden="true" className="absolute left-[1.375rem] top-12 bottom-1 w-0.5 bg-line" />}
                                <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-brand text-lg font-bold text-white ring-4 ring-paper">{i + 1}</span>
                                <Card className="min-w-0 flex-1 px-4 py-3.5 sm:px-5 sm:py-4">
                                    <p className="text-lg leading-relaxed sm:text-xl">{step}</p>
                                </Card>
                            </li>
                        ))}
                    </ol>
                </section>
            )}
        </article>
    );
}

function WhereToGo({ office, lang, t, onOpen }) {
    return (
        <Card className="overflow-hidden">
            <div className="flex items-start gap-4 p-5 sm:gap-5 sm:p-6">
                <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-accent text-ink"><Icon name="pin" className="size-7" /></span>
                <div className="min-w-0 flex-1">
                    <p className="text-base font-bold text-ink-soft">{t.office}</p>
                    <p className="mt-0.5 text-2xl font-bold leading-snug">{tr(office, 'name', lang)}</p>
                    <OfficeFacts office={office} compact />
                </div>
            </div>
            <button type="button" onClick={onOpen}
                className="flex min-h-14 w-full items-center justify-between gap-3 border-t border-line bg-paper/60 px-6 text-lg font-bold text-brand hover:bg-paper">
                {t.viewOffice}<Icon name="chevron" className="size-5" />
            </button>
        </Card>
    );
}

function OfficeFacts({ office, compact = false }) {
    const rows = [['pin', office.location], ['clock', office.office_hours], ['phone', office.phone], ['mail', office.email]]
        .filter(([, v]) => v);
    if (!rows.length) return null;
    return (
        <ul className={compact ? 'mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2' : 'grid gap-4 sm:grid-cols-2'}>
            {rows.map(([icon, v]) => (
                <li key={icon} className={`flex items-start gap-3 ${compact ? 'text-lg text-ink-soft' : 'text-xl'}`}>
                    {compact
                        ? <Icon name={icon} className="mt-0.5 size-5 shrink-0" />
                        : <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name={icon} className="size-5" /></span>}
                    <span className={`min-w-0 break-words ${compact ? '' : 'pt-1.5'}`}>{v}</span>
                </li>
            ))}
        </ul>
    );
}

/* ---- Offices ------------------------------------------------------------- */
function OfficeDetail({ item, data, lang, t, openModule }) {
    const services = (data.services || []).filter((s) => s.office_id === item.id);
    const hasFacts = item.location || item.office_hours || item.phone || item.email || item.contact_person;
    return (
        <article className="space-y-6 sm:space-y-8">
            <DetailTitle title={tr(item, 'name', lang)} lead={tr(item, 'description', lang)}
                chips={item.acronym && <Chip tone="accent">{item.acronym}</Chip>} />
            {hasFacts && (
                <Card className="p-5 sm:p-6">
                    <OfficeFacts office={item} />
                    {item.contact_person && (
                        <p className="mt-4 flex items-center gap-3 border-t border-line pt-4 text-xl">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name="users" className="size-5" /></span>
                            <span><span className="text-ink-soft">{t.contact}:</span> <span className="font-bold">{item.contact_person}</span></span>
                        </p>
                    )}
                </Card>
            )}
            {services.length > 0 && data.modules.some((m) => m.key === 'services') && (
                <section>
                    <SectionTitle>{t.servicesHere}</SectionTitle>
                    <Card className="mt-4 divide-y divide-line overflow-hidden">
                        {services.map((s) => (
                            <button key={s.id} type="button" onClick={() => openModule('services', s.id)}
                                className="flex min-h-16 w-full items-center gap-4 px-5 py-4 text-left text-xl font-bold hover:bg-paper">
                                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name="clipboard" className="size-5" /></span>
                                <span className="flex-1">{tr(s, 'title', lang)}</span>
                                {s.online_url && <Chip tone="brand" icon="globe">{t.online}</Chip>}
                                <Icon name="chevron" className="size-6 text-ink-soft/60" />
                            </button>
                        ))}
                    </Card>
                </section>
            )}
        </article>
    );
}

/* ---- Announcements, About pages and custom sections ---------------------- */
function ArticleDetail({ item, lang, t, kind }) {
    const date = kind === 'announcements' ? formatDate(item.created_at || item.starts_at, lang, { dateStyle: 'long' }) : '';
    return (
        <article className="space-y-6 sm:space-y-8">
            {item.image_url && <img src={item.image_url} alt="" className="max-h-[42vh] w-full rounded-2xl object-cover ring-1 ring-line" />}
            <DetailTitle title={tr(item, 'title', lang)}
                chips={(date || item.is_pinned) && (
                    <>
                        {item.is_pinned && <Chip tone="accent" icon="pin">{lang === 'fil' ? 'Mahalaga' : 'Important'}</Chip>}
                        {date && <Chip icon="calendar">{date}</Chip>}
                    </>
                )} />
            {(tr(item, 'body', lang) || tr(item, 'content', lang)) && (
                <Card className="px-5 py-5 sm:px-8 sm:py-7">
                    <Paragraphs text={tr(item, 'body', lang) || tr(item, 'content', lang)} className="max-w-[65ch]" />
                </Card>
            )}
            <OnlineLinkCard service={item} lang={lang} t={t} />
        </article>
    );
}

/* ---- Events: detail (the month calendar is in EventCalendar.jsx) ----------- */

function DateTile({ iso, lang, large = false }) {
    return (
        <span className={`flex shrink-0 flex-col items-center justify-center rounded-xl text-white ${large ? 'w-28 py-4' : 'w-24 py-3'}`} style={brandPanel}>
            <span className="text-base font-bold uppercase text-accent">{formatDate(iso, lang, { month: 'short' })}</span>
            <span className={`font-extrabold leading-none tabular-nums ${large ? 'text-5xl' : 'text-4xl'}`}>{formatDate(iso, lang, { day: 'numeric' })}</span>
            <span className="mt-1 text-sm text-white/75">{formatDate(iso, lang, { weekday: 'short' })}</span>
        </span>
    );
}

function EventDetail({ item, lang, t }) {
    // All-day activities show dates only (no "12:00 AM").
    const allDay = isAllDay(item);
    const sameDay = !item.ends_at || new Date(item.ends_at).toDateString() === new Date(item.starts_at).toDateString();
    const when = allDay
        ? formatDate(item.starts_at, lang, { dateStyle: 'full' }) + (sameDay ? `, ${t.calAllDay.toLowerCase()}` : ` – ${formatDate(item.ends_at, lang, { dateStyle: 'full' })}`)
        : formatDate(item.starts_at, lang, { dateStyle: 'full', timeStyle: 'short' })
            + (item.ends_at ? ` – ${formatDate(item.ends_at, lang, { dateStyle: 'medium', timeStyle: 'short' })}` : '');
    return (
        <article className="space-y-6 sm:space-y-8">
            {item.image_url && <img src={item.image_url} alt="" className="max-h-[42vh] w-full rounded-2xl object-cover ring-1 ring-line" />}
            <div className="flex items-start gap-4 sm:gap-6">
                <DateTile iso={item.starts_at} lang={lang} large />
                <DetailTitle title={tr(item, 'title', lang)} />
            </div>
            <Card className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6">
                <p className="flex items-start gap-3 text-xl">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name="calendar" className="size-5" /></span>
                    <span className="pt-1.5">{when}</span>
                </p>
                {item.venue && (
                    <p className="flex items-start gap-3 text-xl">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand/[0.08] text-brand"><Icon name="pin" className="size-5" /></span>
                        <span className="pt-1.5"><span className="block text-base text-ink-soft">{t.venue}</span>{item.venue}</span>
                    </p>
                )}
            </Card>
            {tr(item, 'description', lang) && (
                <Card className="px-5 py-5 sm:px-8 sm:py-7"><Paragraphs text={tr(item, 'description', lang)} className="max-w-[65ch]" /></Card>
            )}
        </article>
    );
}

/* ---- FAQs: accordion ----------------------------------------------------- */
function Faqs({ items, lang, openId, setOpenId }) {
    return (
        <ul className="space-y-3">
            {items.map((f) => {
                const open = f.id === openId;
                return (
                    <li key={f.id} className={`overflow-hidden rounded-2xl bg-white shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 transition-colors ${open ? 'ring-brand/40' : 'ring-line'}`}>
                        <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : f.id)}
                            className="flex min-h-20 w-full items-center gap-5 px-6 py-5 text-left">
                            <span className={`grid size-11 shrink-0 place-items-center rounded-xl transition-colors ${open ? 'bg-brand text-white' : 'bg-brand/[0.08] text-brand'}`}>
                                <Icon name="question" className="size-6" />
                            </span>
                            <span className="flex-1 text-[1.45rem] font-bold leading-snug">{tr(f, 'question', lang)}</span>
                            <Icon name="chevron" className={`size-7 shrink-0 text-brand transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
                        </button>
                        {open && <Paragraphs text={tr(f, 'answer', lang)} className="animate-rise border-t border-line px-6 py-5 pl-[5.25rem]" />}
                    </li>
                );
            })}
        </ul>
    );
}
