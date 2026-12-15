import React, { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { tr } from '../lib/i18n';
import { MIMAROPA_PROVINCES, MIMAROPA_VIEWBOX } from './mimaropaMap';

/*
 * Organizational chart, styled after an official agency chart: deep navy field,
 * the head of office large at the top, a gold spine down to labeled rows, and
 * gold-outlined unit boxes holding pill-shaped name cards. Everything comes from
 * Admin → Org structure / Officials, so a new officer is one edit.
 */

const field = {
    background: [
        'radial-gradient(60rem 30rem at 50% -8rem, color-mix(in oklab, var(--color-brand) 55%, white 8%) 0%, transparent 70%)',
        'linear-gradient(180deg, color-mix(in oklab, var(--color-brand) 78%, black) 0%, color-mix(in oklab, var(--color-brand) 52%, black) 100%)',
    ].join(','),
};

const initialsOf = (name) => (name || '').replace(/,.*$/, '').split(/\s+/)
    .filter((w) => /^[A-Za-zÑñ]/.test(w) && !/^(atty|dr|engr|mr|ms|mrs)\.?$/i.test(w))
    .filter((w, i, a) => i === 0 || i === a.length - 1).map((w) => w[0]).join('').toUpperCase();

function Photo({ person, className = 'size-12 text-base', ring = 'ring-2' }) {
    const [broken, setBroken] = useState(false);
    if (person.image_url && !broken) {
        return <img src={person.image_url} alt="" onError={() => setBroken(true)}
            className={`shrink-0 rounded-full bg-white object-cover object-[center_20%] ${ring} ring-accent ${className}`} />;
    }
    return (
        <span aria-hidden="true" className={`grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-white to-[#dfe6f3] font-bold text-brand ${ring} ring-accent ${className}`}>
            <span className="leading-none">{initialsOf(person.name)}</span>
        </span>
    );
}

/** Pill name card: round photo, name, position. */
function PersonPill({ person, unit, lang, t, onOpen, size = 'md' }) {
    if (!person.name) return <VacantPill title={tr(person, 'position', lang)} label={t.orgVacant} />;
    const big = size === 'lg';
    return (
        <button type="button" onClick={() => onOpen(person, unit)}
            className={`group flex w-full min-w-0 items-center gap-3 rounded-full bg-white/[0.07] text-left ring-1 ring-white/15 transition-colors hover:bg-white/[0.13] active:bg-white/[0.18] ${big ? 'p-2 pr-6' : 'p-1.5 pr-4'}`}>
            <Photo person={person} className={big ? 'size-16 text-xl' : 'size-12 text-base'} />
            <span className="min-w-0 flex-1">
                <span className={`block font-bold leading-tight text-white ${big ? 'text-lg' : 'text-[0.98rem]'}`}>{person.name}</span>
                {tr(person, 'position', lang) && <span className="mt-0.5 block text-[0.82rem] leading-snug text-white/65">{tr(person, 'position', lang)}</span>}
            </span>
        </button>
    );
}

/**
 * Large leadership card. The photo sits in a gold ring with a thin white inner
 * border (like an ID portrait), the name on a gold-edged plate below it, then
 * the position and office. Both leaders' photos share one center line, so the
 * connector between them meets each ring in the middle.
 */
function Leader({ person, unit, lang, onOpen, primary, inTree }) {
    return (
        <button type="button" onClick={() => onOpen(person, unit)}
            className={`group flex w-full max-w-[34rem] flex-col items-center text-center ${primary || inTree ? '' : 'md:mt-4'}`}>
            <span className={`relative rounded-full bg-gradient-to-b from-[color-mix(in_oklab,var(--color-accent)_85%,white)] via-accent to-[color-mix(in_oklab,var(--color-accent)_55%,black)] p-1.5 shadow-[0_18px_40px_-18px_rgba(0,0,0,0.85),0_0_0_6px_color-mix(in_oklab,var(--color-accent)_14%,transparent)] transition-transform duration-200 group-hover:scale-[1.02] group-active:scale-95`}>
                <span className="block rounded-full bg-white p-1">
                    <Photo person={person} ring="ring-0" className={primary ? 'size-36 text-5xl sm:size-40' : 'size-28 text-4xl sm:size-32'} />
                </span>
            </span>
            <span className={`relative mt-5 rounded-xl border border-accent/80 bg-[color-mix(in_oklab,var(--color-brand)_60%,black)] px-6 py-2.5 font-bold leading-tight text-white shadow-[0_12px_28px_-14px_rgba(0,0,0,0.8)] sm:whitespace-nowrap ${primary ? 'text-xl sm:text-[1.6rem]' : 'text-lg sm:text-xl'}`}>
                {person.name}
            </span>
            {tr(person, 'position', lang) && <span className="mt-3 max-w-[22rem] text-base leading-snug text-white/80">{tr(person, 'position', lang)}</span>}
            <span className="mt-1.5 text-sm font-bold uppercase tracking-wide text-accent">{tr(unit, 'name', lang)}</span>
        </button>
    );
}

/** Photo spot for a unit or section with nobody assigned yet: silhouette in the same ring. */
function VacantPill({ label, title }) {
    return (
        <div className="flex w-full min-w-0 items-center gap-3 rounded-full border border-dashed border-white/20 bg-white/[0.04] p-1.5 pr-4">
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-white/10 text-white/45 ring-2 ring-accent/40">
                <Icon name="person" className="size-7" />
            </span>
            <span className="min-w-0 flex-1">
                {title && <span className="block text-[0.95rem] font-bold leading-tight text-white">{title}</span>}
                <span className={`block text-[0.82rem] leading-snug text-white/55 ${title ? 'mt-0.5' : 'italic'}`}>{label}</span>
            </span>
        </div>
    );
}

/** Head posts first (shown large); staff (e.g. Computer Programmer II) go in the smaller list. */
const splitPeople = (unit) => {
    const people = unit.officials || [];
    return { people, heads: people.filter((p) => !p.is_staff), staff: people.filter((p) => p.is_staff) };
};

/** Small "Staff (n)" button under a unit's head; the staff themselves are listed in the pop-up card. */
function StaffChip({ staff, t, onClick, center = false }) {
    if (!staff.length) return null;
    return (
        <div className={`mt-1.5 flex ${center ? 'justify-center' : 'pl-1'}`}>
            <button type="button" onClick={onClick}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[0.75rem] font-bold text-accent ring-1 ring-accent/30 transition-colors hover:bg-white/[0.12] active:bg-white/[0.18]">
                <Icon name="users" className="size-3.5" />{t.orgStaff} ({staff.length})
            </button>
        </div>
    );
}

/** Staff list inside the pop-up card: photo (or silhouette), name (or "To be announced"), position. */
function StaffRoster({ staff, lang, t }) {
    return (
        <section className="mt-6 text-left">
            <h3 className="flex items-center gap-2 px-1 text-base font-bold text-accent"><Icon name="users" className="size-5" />{t.orgStaff} ({staff.length})</h3>
            <ul className="mt-2.5 max-h-[38vh] divide-y divide-white/10 overflow-y-auto rounded-2xl bg-white/[0.06] ring-1 ring-white/10 [scrollbar-width:thin]">
                {staff.map((p) => (
                    <li key={p.id} className="flex items-center gap-3.5 px-3.5 py-3">
                        {p.name
                            ? <Photo person={p} className="size-14 text-lg" />
                            : <span aria-hidden="true" className="grid size-14 shrink-0 place-items-center rounded-full border border-dashed border-white/25 bg-white/10 text-white/45 ring-2 ring-accent/40"><Icon name="person" className="size-7" /></span>}
                        <span className="min-w-0 flex-1">
                            <span className={`block leading-tight ${p.name ? 'text-[1.05rem] font-bold text-white' : 'italic text-white/60'}`}>{p.name || t.orgVacant}</span>
                            {tr(p, 'position', lang) && <span className="mt-0.5 block text-[0.9rem] leading-snug text-white/70">{tr(p, 'position', lang)}</span>}
                        </span>
                    </li>
                ))}
            </ul>
        </section>
    );
}

/** A unit box: gold outline, title tab, its head(s) and staff, then its sections nested inside. */
function UnitBox({ unit, childrenOf, lang, t, onOpen, highlight, depth = 0 }) {
    const kids = childrenOf(unit.id);
    const { people, heads, staff } = splitPeople(unit);
    const lit = highlight === unit.id;
    const name = tr(unit, 'name', lang);

    if (depth > 0) {
        // Section with nobody named yet and no staff: one photo spot titled with the section name.
        if (!kids.length && !staff.length && heads.every((p) => !p.name) && heads.length <= 1) {
            return (
                <li data-unit={unit.id} className={`rounded-full ${lit ? 'ring-2 ring-accent' : ''}`}>
                    <VacantPill title={name} label={t.orgVacant} />
                </li>
            );
        }
        return (
            <li data-unit={unit.id} className={`rounded-xl bg-white/[0.04] p-2.5 ring-1 ${lit ? 'ring-accent' : 'ring-white/10'}`}>
                <p className="px-1 pb-2 text-[0.9rem] font-bold text-accent">{name}</p>
                <div className="space-y-2">
                    {heads.map((p) => <PersonPill key={p.id} person={p} unit={unit} lang={lang} t={t} onOpen={onOpen} />)}
                </div>
                <StaffChip staff={staff} t={t} onClick={() => onOpen(heads[0] ?? null, unit)} />
                {kids.length > 0 && (
                    <ul className="mt-2 space-y-1.5">
                        {kids.map((k) => <UnitBox key={k.id} unit={k} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} depth={depth + 1} />)}
                    </ul>
                )}
            </li>
        );
    }

    return (
        <section data-unit={unit.id}
            className={`relative flex flex-col rounded-2xl border bg-[color-mix(in_oklab,var(--color-brand)_30%,transparent)] px-3.5 pb-3.5 pt-7 backdrop-blur-[2px] transition-shadow ${lit ? 'border-accent shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-accent)_45%,transparent)]' : 'border-accent/45'}`}>
            {/* Title tab sitting on the box edge */}
            <h3 className="absolute -top-3.5 left-3 right-3 flex">
                <span className="inline-flex min-w-0 max-w-full items-center gap-2 rounded-full bg-accent px-3.5 py-1 text-[0.85rem] font-bold leading-tight text-ink shadow-[0_6px_14px_-8px_rgba(0,0,0,0.8)]">
                    <span className="truncate">{unit.acronym || name}</span>
                </span>
            </h3>
            {unit.acronym && <p className="mb-3 px-1 text-[1.02rem] font-bold leading-snug text-white">{name}</p>}
            {heads.length > 0 && (
                <div className="space-y-2">
                    {heads.map((p) => <PersonPill key={p.id} person={p} unit={unit} lang={lang} t={t} onOpen={onOpen} />)}
                </div>
            )}
            {/* Nobody assigned yet: keep the head's photo spot so the box reads as a unit, not a label */}
            {!heads.length && !kids.length && <VacantPill label={t.orgVacant} />}
            <StaffChip staff={staff} t={t} onClick={() => onOpen(heads[0] ?? null, unit)} />
            {kids.length > 0 && (
                <ul className={`${people.length ? 'mt-3 border-t border-white/10 pt-3' : ''} ${!people.length && kids.length > 4 ? 'grid gap-1.5 sm:grid-cols-2 xl:grid-cols-4' : 'space-y-1.5'}`}>
                    {kids.map((k) => <UnitBox key={k.id} unit={k} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} depth={1} />)}
                </ul>
            )}
        </section>
    );
}

/**
 * The region's islands as one large backdrop behind the whole chart (Mindoro,
 * Marinduque, Romblon, Palawan): faint gold coastline with a soft fill, the way
 * regional org charts are often printed over their map. Decorative only.
 */
function MimaropaMap() {
    return (
        <svg aria-hidden="true" viewBox={MIMAROPA_VIEWBOX} preserveAspectRatio="xMidYMin meet"
            className="pointer-events-none absolute left-1/2 top-[4rem] h-[calc(100%-6rem)] w-[min(96%,100rem)] -translate-x-1/2 text-accent">
            <g fill="currentColor" fillOpacity="0.07" stroke="currentColor" strokeOpacity="0.3" strokeWidth="1.25" strokeLinejoin="round">
                {MIMAROPA_PROVINCES.map((p) => <path key={p.name} d={p.d} vectorEffect="non-scaling-stroke" />)}
            </g>
        </svg>
    );
}

/** Gold label on the spine that starts each row of boxes. */
function RowLabel({ children }) {
    return (
        <div className="relative flex justify-center">
            <span className="relative rounded-full border border-accent/70 bg-[color-mix(in_oklab,var(--color-brand)_62%,black)] px-5 py-1.5 text-base font-bold text-accent shadow-[0_8px_20px_-12px_rgba(0,0,0,0.8)]">
                {children}
            </span>
        </div>
    );
}

/**
 * Pop-up for a head (or the unit's vacant head post): large portrait, name, position,
 * the unit, then the unit's staff. Staff are only listed here, keeping the chart clean.
 */
function PersonCard({ person, unit, lang, t, onClose }) {
    const closeRef = useRef(null);
    useEffect(() => {
        closeRef.current?.focus();
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const staff = person?.is_staff ? [] : (unit.officials || []).filter((p) => p.is_staff);
    const named = !!person?.name;
    const position = person ? tr(person, 'position', lang) : '';
    const photoSize = staff.length ? 'size-36 text-5xl' : 'size-44 text-6xl';

    return (
        <div role="dialog" aria-modal="true" aria-label={person?.name || tr(unit, 'name', lang)} onClick={onClose}
            className="fixed inset-0 z-50 grid place-items-center bg-ink/70 p-5 backdrop-blur-sm">
            <div onClick={(e) => e.stopPropagation()}
                className={`animate-rise relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-3xl text-center text-white shadow-2xl ring-1 ring-accent/50 ${staff.length ? 'max-w-xl' : 'max-w-md'}`} style={field}>
                <button ref={closeRef} type="button" onClick={onClose} aria-label={t.close}
                    className="absolute right-3 top-3 z-10 grid size-12 place-items-center rounded-full bg-white/10 text-white hover:bg-white/20">
                    <Icon name="close" className="size-6" />
                </button>
                <div className="overflow-y-auto px-6 pb-7 pt-10 sm:px-8 [scrollbar-width:none]">
                    <span className="mx-auto inline-block rounded-full bg-gradient-to-b from-accent to-[color-mix(in_oklab,var(--color-accent)_60%,black)] p-1.5">
                        {named
                            ? <Photo person={person} ring="ring-0" className={photoSize} />
                            : <span aria-hidden="true" className={`grid place-items-center rounded-full bg-[color-mix(in_oklab,var(--color-brand)_55%,black)] text-white/50 ${photoSize}`}><Icon name="person" className="size-1/2" /></span>}
                    </span>
                    <p className={`mt-5 text-2xl font-bold leading-tight ${named ? '' : 'italic text-white/75'}`}>{named ? person.name : t.orgVacant}</p>
                    {position && <p className="mt-2 text-lg leading-snug text-white/80">{position}</p>}
                    <p className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full bg-accent px-4 py-1.5 text-base font-bold text-ink">
                        <Icon name="building" className="size-5 shrink-0" />{unit.acronym ? `${unit.acronym} – ` : ''}{tr(unit, 'name', lang)}
                    </p>
                    {staff.length > 0 && <StaffRoster staff={staff} lang={lang} t={t} />}
                </div>
            </div>
        </div>
    );
}

/* ---------- Tree layout (wide screens), after the regional office's own chart format ----------
 *
 *                 ( Regional Director )
 *                          │
 *   [ Unit heads ] ────────┼──────── ( Assistant Regional Director )
 *                          │
 *                 Functional divisions
 *        ┌──────────┬──────┴───┬──────────┐
 *     [ Div ]    [ Div ]    [ Div ]    [ Div ]
 *        │          │          │          │
 *    [Section]  [Section]  [Section]  [Section]
 */

const line = 'bg-accent/75';
const solid = 'bg-[color-mix(in_oklab,var(--color-brand)_62%,black)]';

/** Vertical person card for narrow tree columns: photo on top, name and position below. */
function PersonTile({ person, unit, lang, t, onOpen }) {
    if (!person.name) {
        // Vacant post: silhouette, the post's title, "To be announced".
        return (
            <div className="flex flex-col items-center px-2 py-2">
                <span aria-hidden="true" className="grid size-20 place-items-center rounded-full border border-dashed border-white/25 bg-white/10 text-white/45 ring-2 ring-accent/40">
                    <Icon name="person" className="size-10" />
                </span>
                {tr(person, 'position', lang) && <span className="mt-2.5 block text-[0.85rem] font-bold leading-tight text-white/85">{tr(person, 'position', lang)}</span>}
                <span className="mt-1 text-[0.8rem] italic text-white/55">{t.orgVacant}</span>
            </div>
        );
    }
    return (
        <button type="button" onClick={() => onOpen(person, unit)}
            className="group flex w-full flex-col items-center rounded-xl px-2 py-2 text-center transition-colors hover:bg-white/[0.08] active:bg-white/[0.14]">
            <Photo person={person} className="size-20 text-2xl" />
            <span className="mt-2.5 block font-bold leading-tight text-white">{person.name}</span>
            {tr(person, 'position', lang) && <span className="mt-1 block text-[0.8rem] leading-snug text-white/65">{tr(person, 'position', lang)}</span>}
        </button>
    );
}

/** A division (or any unit) box in the tree: gold tab, full name, its head. Sections hang below it, not inside. */
function TreeBox({ unit, lang, t, onOpen, highlight }) {
    const { heads, staff } = splitPeople(unit);
    const name = tr(unit, 'name', lang);
    const lit = highlight === unit.id;
    return (
        <section data-unit={unit.id}
            className={`relative z-10 rounded-2xl border px-3 pb-3 pt-6 text-center ${solid} shadow-[0_14px_30px_-18px_rgba(0,0,0,0.9)] ${lit ? 'border-accent shadow-[0_0_0_3px_color-mix(in_oklab,var(--color-accent)_45%,transparent)]' : 'border-accent/55'}`}>
            <h3 className="absolute -top-3.5 inset-x-2 flex justify-center">
                <span className="max-w-full truncate rounded-full bg-accent px-3.5 py-1 text-[0.85rem] font-bold leading-tight text-ink shadow-[0_6px_14px_-8px_rgba(0,0,0,0.8)]">{unit.acronym || name}</span>
            </h3>
            {unit.acronym && <p className="mb-2 text-[0.95rem] font-bold leading-snug text-white">{name}</p>}
            {heads.length > 0
                ? <div className="space-y-1">{heads.map((p) => <PersonTile key={p.id} person={p} unit={unit} lang={lang} t={t} onOpen={onOpen} />)}</div>
                : (
                    <div className="flex flex-col items-center py-2">
                        <span aria-hidden="true" className="grid size-20 place-items-center rounded-full border border-dashed border-white/25 bg-white/10 text-white/45 ring-2 ring-accent/40">
                            <Icon name="person" className="size-10" />
                        </span>
                        <span className="mt-2.5 text-[0.82rem] italic text-white/55">{t.orgVacant}</span>
                    </div>
                )}
            <StaffChip staff={staff} t={t} center onClick={() => onOpen(heads[0] ?? null, unit)} />
        </section>
    );
}

/** One division column: the division box, then each section head joined by a short gold stub. */
function DivisionColumn({ unit, childrenOf, lang, t, onOpen, highlight }) {
    const sections = childrenOf(unit.id);
    return (
        <div className="flex flex-col">
            <TreeBox unit={unit} lang={lang} t={t} onOpen={onOpen} highlight={highlight} />
            {sections.length > 0 && (
                <div className="flex flex-col">
                    {sections.map((s) => (
                        <React.Fragment key={s.id}>
                            <span aria-hidden="true" className={`mx-auto block h-4 w-0.5 ${line}`} />
                            <ul className={`relative z-10 overflow-hidden rounded-[1.6rem] ${solid}`}>
                                <UnitBox unit={s} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} depth={1} />
                            </ul>
                        </React.Fragment>
                    ))}
                </div>
            )}
        </div>
    );
}

/** A row of columns hanging from one horizontal bus line, each with its own drop line. */
function Bus({ units, render }) {
    return (
        <div className="flex">
            {units.map((u, i) => {
                const first = i === 0, last = i === units.length - 1;
                return (
                    <div key={u.id} className="relative min-w-0 flex-1 px-2.5 pt-9">
                        {units.length > 1 && <span aria-hidden="true" className={`absolute top-0 h-0.5 ${line} ${first ? 'left-1/2 right-0' : last ? 'left-0 right-1/2' : 'inset-x-0'}`} />}
                        <span aria-hidden="true" className={`absolute left-1/2 top-0 h-9 w-0.5 -translate-x-1/2 ${line}`} />
                        {render(u)}
                    </div>
                );
            })}
        </div>
    );
}

/** Units placed to the side of the spine (e.g. unit heads), listed in one gold-edged panel. */
function SidePanel({ row, childrenOf, lang, t, onOpen, highlight }) {
    return (
        <section className={`relative z-10 w-full max-w-[26rem] rounded-2xl border border-accent/55 px-3.5 pb-3.5 pt-7 ${solid} shadow-[0_14px_30px_-18px_rgba(0,0,0,0.9)]`}>
            <h3 className="absolute -top-3.5 left-3 right-3 flex">
                <span className="rounded-full bg-accent px-3.5 py-1 text-[0.85rem] font-bold leading-tight text-ink">{tr(row.label, 'group', lang)}</span>
            </h3>
            <ul className="space-y-2">
                {row.units.map((u) => <UnitBox key={u.id} unit={u} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} depth={1} />)}
            </ul>
        </section>
    );
}

function Tree({ primary, others, sideRows, mainRows, childrenOf, lang, t, onOpen, highlight, width }) {
    const perRow = Math.max(2, Math.floor(width / 215));
    const chunk = (list) => {
        const lines = Math.ceil(list.length / perRow);
        const size = Math.ceil(list.length / lines);
        return Array.from({ length: lines }, (_, i) => list.slice(i * size, (i + 1) * size));
    };
    const spine = (extra = '') => <span aria-hidden="true" className={`absolute left-1/2 w-0.5 -translate-x-1/2 ${line} ${extra}`} />;
    const hasBand = others.length > 0 || sideRows.length > 0;

    return (
        <div className="mt-10">
            {primary && (
                <div className="flex justify-center">
                    <Leader person={primary.person} unit={primary.unit} lang={lang} onOpen={onOpen} primary />
                </div>
            )}

            {hasBand && (
                // Branch band: unit heads off to the left, the assistant director off to the right.
                <div className="relative grid grid-cols-2 pt-10">
                    {spine('inset-y-0')}
                    <div className="flex flex-col items-end justify-center gap-6">
                        {sideRows.map((row) => (
                            <div key={row.key} className="flex w-full items-center justify-end">
                                <SidePanel row={row} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} />
                                <span aria-hidden="true" className={`h-0.5 w-[clamp(2rem,6vw,7rem)] shrink-0 ${line}`} />
                            </div>
                        ))}
                    </div>
                    <div className="flex flex-col gap-6">
                        {others.map(({ person, unit }) => (
                            <div key={person.id} className="relative flex items-start pl-[clamp(2rem,6vw,7rem)]">
                                {/* Branch from the spine to the middle of the photo (the photo covers its end) */}
                                <span aria-hidden="true" className={`absolute left-0 top-[calc(4.625rem-1px)] h-0.5 w-[calc(clamp(2rem,6vw,7rem)+12rem)] ${line}`} />
                                <div className="relative w-[24rem] max-w-full">
                                    <Leader person={person} unit={unit} lang={lang} onOpen={onOpen} inTree />
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {mainRows.map((row, ri) => {
                const lastRow = ri === mainRows.length - 1;
                const single = row.units.length === 1;
                const chunks = single ? [] : chunk(row.units);
                return (
                    <section key={row.key || ri} className="relative pt-10">
                        {/* Spine runs through this row to the next one (behind the boxes) */}
                        {spine(lastRow ? 'top-0 h-10' : 'inset-y-0')}
                        {row.key && <div className="relative z-10"><RowLabel>{tr(row.label, 'group', lang)}</RowLabel></div>}
                        {single ? (
                            <div className="relative z-10 mt-8">
                                {spine('-top-8 h-8')}
                                <div className={`rounded-2xl ${solid}`}>
                                    <UnitBox unit={row.units[0]} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} />
                                </div>
                            </div>
                        ) : chunks.map((units, ci) => (
                            <div key={ci} className="relative">
                                {/* Down to this bus; through it to the next one when the row wraps */}
                                {spine(ci < chunks.length - 1 ? 'inset-y-0' : 'top-0 h-6')}
                                <div className="pt-6">
                                    <Bus units={units} render={(u) => <DivisionColumn unit={u} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlight} />} />
                                </div>
                                {ci < chunks.length - 1 && <div className="h-4" />}
                            </div>
                        ))}
                    </section>
                );
            })}
        </div>
    );
}

export default function OrgChart({ units, org, lang, t, title, highlightId }) {
    const [open, setOpen] = useState(null); // { person, unit }
    const rootRef = useRef(null);

    const { roots, childrenOf, rows } = useMemo(() => {
        const byParent = new Map();
        for (const u of units) {
            const k = u.parent_id ?? 0;
            if (!byParent.has(k)) byParent.set(k, []);
            byParent.get(k).push(u);
        }
        const childrenOf = (id) => byParent.get(id) || [];
        const roots = childrenOf(0);
        // Units directly under the leadership, grouped into rows by their row label (in order of first use).
        const rows = [];
        for (const r of roots) {
            for (const u of childrenOf(r.id)) {
                const key = u.group_en || '';
                let row = rows.find((x) => x.key === key);
                if (!row) rows.push(row = { key, label: u, units: [] });
                row.units.push(u);
            }
        }
        return { roots, childrenOf, rows };
    }, [units]);

    // Wide enough for the tree? Measure the chart's own content width.
    const bodyRef = useRef(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const el = bodyRef.current;
        if (!el) return;
        const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
        ro.observe(el);
        return () => ro.disconnect();
    }, []);
    const tree = width >= 960;

    // Opened from search: bring that unit into view.
    useEffect(() => {
        if (!highlightId) return;
        rootRef.current?.querySelector(`[data-unit="${highlightId}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, [highlightId, tree]);

    const leaders = roots.flatMap((u) => (u.officials || []).map((p) => ({ person: p, unit: u })));
    const sideRows = rows.filter((r) => r.key && r.units.some((u) => u.group_layout === 'side'));
    const mainRows = rows.filter((r) => !sideRows.includes(r));
    const onOpen = (person, unit) => setOpen({ person, unit });
    const cols = (n) => (n === 1 ? '' : n === 2 ? 'lg:grid-cols-2' : n === 3 ? 'md:grid-cols-3' : 'md:grid-cols-2 xl:grid-cols-4');

    return (
        <div ref={rootRef} className="relative min-h-full overflow-hidden text-white" style={field}>
            {/* Faint seal-like rings behind the leadership, the chart's one ornament */}
            <svg aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-14rem] size-[44rem] -translate-x-1/2 text-accent" viewBox="0 0 200 200" fill="none">
                {[96, 80, 64].map((r, i) => <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth={0.5} opacity={0.18 - i * 0.04} />)}
            </svg>
            <MimaropaMap />

            <div ref={bodyRef} className="relative mx-auto max-w-[110rem] px-4 pb-12 pt-8 sm:px-8 sm:pt-10">
                <header className="text-center">
                    <p className="text-base font-bold text-accent sm:text-lg">{org?.short_name || org?.name}</p>
                    <h2 className="mt-1 text-[1.9rem] font-bold leading-tight sm:text-[2.6rem]">{title}</h2>
                    <span aria-hidden="true" className="mx-auto mt-3 block h-1 w-24 rounded-full bg-accent" />
                    <p className="mt-3 text-base text-white/70">{t.orgHint}</p>
                </header>

                {tree ? (
                    <Tree primary={leaders[0]} others={leaders.slice(1)} sideRows={sideRows} mainRows={mainRows}
                        childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlightId} width={width} />
                ) : <>
                {leaders.length > 0 && (
                    <div className="relative mt-10 flex flex-wrap items-start justify-center gap-x-16 gap-y-8">
                        {/* Link between the leaders (wide screens) */}
                        {leaders.length > 1 && <span aria-hidden="true" className="absolute left-1/2 top-[calc(5.625rem-1px)] hidden h-0.5 w-[min(38rem,62%)] -translate-x-1/2 bg-gradient-to-r from-transparent via-accent/70 to-transparent md:block" />}
                        {leaders.map(({ person, unit }, i) => (
                            <div key={person.id} className="relative flex justify-center">
                                <Leader person={person} unit={unit} lang={lang} onOpen={onOpen} primary={i === 0} />
                            </div>
                        ))}
                    </div>
                )}

                {rows.map((row, i) => (
                    <section key={row.key || i} className="relative">
                        {/* Gold spine joining each row to the one above */}
                        <span aria-hidden="true" className="mx-auto block h-10 w-0.5 bg-gradient-to-b from-accent/30 to-accent/80" />
                        {row.key && <RowLabel>{tr(row.label, 'group', lang)}</RowLabel>}
                        <div className={`mt-8 grid items-start gap-x-5 gap-y-8 ${cols(row.units.length)}`}>
                            {row.units.map((u) => (
                                <UnitBox key={u.id} unit={u} childrenOf={childrenOf} lang={lang} t={t} onOpen={onOpen} highlight={highlightId} />
                            ))}
                        </div>
                    </section>
                ))}
                </>}
            </div>

            {open && <PersonCard person={open.person} unit={open.unit} lang={lang} t={t} onClose={() => setOpen(null)} />}
        </div>
    );
}
