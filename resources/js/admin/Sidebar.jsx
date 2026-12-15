import React, { useEffect, useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { initials } from '../lib/format';

export const SIDEBAR_WIDE = 280;
export const SIDEBAR_SLIM = 84;

const store = {
    get(key, fallback) {
        try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); } catch { return fallback; }
    },
    set(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* blocked storage: just don't remember */ }
    },
};

/** True on screens wide enough for a fixed sidebar (Tailwind's md breakpoint). */
export function useWideScreen() {
    const query = '(min-width: 768px)';
    const [wide, setWide] = useState(() => window.matchMedia(query).matches);
    useEffect(() => {
        const mq = window.matchMedia(query);
        const on = () => setWide(mq.matches);
        mq.addEventListener('change', on);
        return () => mq.removeEventListener('change', on);
    }, []);
    return wide;
}

/** "Icons only" preference, remembered per browser. Only applies on wide screens. */
export function useSlimSidebar() {
    const [slim, setSlim] = useState(() => store.get('admin_nav_slim', false));
    useEffect(() => store.set('admin_nav_slim', slim), [slim]);
    return [slim, setSlim];
}

/**
 * Admin navigation. Groups (Kiosk content, Custom sections, Administration) fold open
 * and closed; the group holding the current page always stays open. "Icons only"
 * mode shows a name tooltip on hover. On phones the menu slides in from the left.
 *
 * groups: [{ id, label, sub?, items: [{ to, label, icon, hidden? }], action?: { to, label } }]
 */
export default function Sidebar({ org, user, groups, slim: slimPref, setSlim, wide, mobileOpen, setMobileOpen, onLogout }) {
    const { pathname } = useLocation();
    const navigate = useNavigate();
    const slim = slimPref && wide;
    const [folded, setFolded] = useState(() => store.get('admin_nav_folded', {}));
    const [tip, setTip] = useState(null); // { label, top }

    useEffect(() => store.set('admin_nav_folded', folded), [folded]);
    useEffect(() => { setMobileOpen(false); setTip(null); }, [pathname, setMobileOpen]);

    const holdsCurrent = (g) => g.items.some((i) => pathname === i.to || pathname.startsWith(i.to + '/'));
    const isOpen = (g) => slim || holdsCurrent(g) || !folded[g.id];
    const toggle = (g) => setFolded((f) => ({ ...f, [g.id]: isOpen(g) }));

    const tipProps = (label) => (slim ? {
        onMouseEnter: (e) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ label, top: r.top + r.height / 2 }); },
        onFocus: (e) => { const r = e.currentTarget.getBoundingClientRect(); setTip({ label, top: r.top + r.height / 2 }); },
        onMouseLeave: () => setTip(null),
        onBlur: () => setTip(null),
        'aria-label': label,
    } : {});

    const logo = org.logo_url
        ? <img src={org.logo_url} alt="" className="size-11 shrink-0 rounded-full bg-white object-contain p-0.5 ring-2 ring-white/25" />
        : <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white font-extrabold text-brand">{initials(org.short_name || org.name)}</span>;

    const link = (l, sub = false) => (
        <NavLink key={l.to} to={l.to} end={l.end} {...tipProps(l.label)}
            className={({ isActive }) => [
                'relative flex items-center gap-3 rounded-xl font-medium transition-colors duration-150',
                slim ? 'justify-center px-0 py-2.5' : sub ? 'py-2 pl-3 pr-2.5 text-[14.5px]' : 'px-3 py-2.5 text-[15px]',
                isActive ? 'bg-white text-brand shadow-[0_6px_16px_-8px_rgba(0,0,0,0.45)]' : 'text-white/80 hover:bg-white/10 hover:text-white',
            ].join(' ')}>
            {({ isActive }) => (
                <>
                    {isActive && <span aria-hidden="true" className="absolute -left-3 top-1/2 h-6 w-1 -translate-y-1/2 rounded-full bg-accent" />}
                    <Icon name={l.icon} className={`shrink-0 ${sub && !slim ? 'size-[18px]' : 'size-5'}`} />
                    {!slim && <span className="min-w-0 flex-1 truncate">{l.label}</span>}
                    {!slim && l.hidden && (
                        <span title="Hidden on the kiosk" className={isActive ? 'text-brand/55' : 'text-white/45'}>
                            <Icon name="eyeOff" className="size-4" />
                            <span className="sr-only">(hidden on the kiosk)</span>
                        </span>
                    )}
                </>
            )}
        </NavLink>
    );

    return (
        <>
            {!wide && (
                <div aria-hidden="true" onClick={() => setMobileOpen(false)}
                    className={`fixed inset-0 z-30 bg-ink/50 backdrop-blur-[2px] transition-opacity duration-200 ${mobileOpen ? 'opacity-100' : 'pointer-events-none opacity-0'}`} />
            )}

            <aside aria-label="Admin menu" inert={!wide && !mobileOpen ? true : undefined}
                className={wide
                    ? 'sticky top-0 flex h-screen flex-col overflow-hidden text-white'
                    : `fixed inset-y-0 left-0 z-40 flex w-[290px] max-w-[85vw] flex-col overflow-hidden text-white shadow-2xl transition-transform duration-200 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}
                style={{ background: 'linear-gradient(170deg, var(--color-brand) 0%, color-mix(in oklab, var(--color-brand) 62%, black) 100%)' }}>
                {/* Faint arcs, echoing the kiosk's home panel */}
                <svg aria-hidden="true" className="pointer-events-none absolute -bottom-28 -left-28 size-80 text-accent" viewBox="0 0 200 200" fill="none">
                    {[96, 78].map((r, i) => <circle key={r} cx="100" cy="100" r={r} stroke="currentColor" strokeWidth={0.8} opacity={0.24 - i * 0.09} />)}
                </svg>

                <div className={`relative flex items-center gap-3 pb-5 pt-6 ${slim ? 'flex-col px-3' : 'px-5'}`}>
                    {logo}
                    {!slim && (
                        <div className="min-w-0 flex-1">
                            <p className="line-clamp-2 text-[17px] font-bold leading-tight">{org.short_name || org.name}</p>
                            <p className="truncate text-sm text-white/65">Kiosk admin</p>
                        </div>
                    )}
                    {wide ? (
                        <button type="button" onClick={() => { setSlim((s) => !s); setTip(null); }}
                            aria-label={slim ? 'Show menu names' : 'Show icons only'} title={slim ? 'Show menu names' : 'Show icons only'}
                            className="grid size-9 shrink-0 place-items-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white">
                            <Icon name="sidebar" className="size-5" />
                        </button>
                    ) : (
                        <button type="button" onClick={() => setMobileOpen(false)} aria-label="Close menu"
                            className="grid size-10 shrink-0 place-items-center rounded-lg text-white/80 hover:bg-white/10">
                            <Icon name="close" className="size-5" />
                        </button>
                    )}
                </div>

                <nav aria-label="Admin" onScroll={() => setTip(null)}
                    className={`relative flex-1 overflow-y-auto overflow-x-hidden pb-4 [scrollbar-color:rgba(255,255,255,0.25)_transparent] [scrollbar-width:thin] ${slim ? 'px-3' : 'px-4'}`}>
                    {link({ to: '/admin', end: true, label: 'Dashboard', icon: 'chart' })}

                    {groups.filter((g) => g.items.length || g.action).map((g) => {
                        const open = isOpen(g);
                        return (
                            <div key={g.id} className="pt-4">
                                {slim ? (
                                    <div aria-hidden="true" className="mx-2 mb-3 h-px bg-white/15" />
                                ) : (
                                    <button type="button" onClick={() => toggle(g)} aria-expanded={open}
                                        className="mb-1 flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-[13.5px] font-medium text-white/60 transition-colors hover:bg-white/5 hover:text-white">
                                        <span className="flex-1">{g.label}</span>
                                        {g.sub && <span className="rounded-full bg-white/15 px-2 text-xs font-bold tabular-nums text-white/85">{g.items.length}</span>}
                                        <Icon name="chevron" className={`size-4 transition-transform duration-200 ${open ? 'rotate-90' : ''}`} />
                                    </button>
                                )}

                                {/* Fold animation via grid rows; `inert` keeps folded links out of the tab order */}
                                <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}
                                    inert={open ? undefined : true}>
                                    {/* -ml-3/pl-3 widens the clip box so the active marker at -left-3 isn't cut off */}
                                    <div className="-ml-3 min-h-0 overflow-hidden pl-3">
                                        <div className={`space-y-0.5 ${g.sub && !slim ? 'ml-5 border-l border-white/15 pl-2.5' : ''}`}>
                                            {g.items.map((l) => link(l, g.sub))}
                                            {g.action && (
                                                <button type="button" onClick={() => navigate(g.action.to)} {...tipProps(g.action.label)}
                                                    className={`flex w-full items-center gap-3 rounded-xl border border-dashed border-white/25 text-left font-medium text-white/70 transition-colors hover:border-white/50 hover:bg-white/10 hover:text-white ${slim ? 'justify-center py-2.5' : 'py-2 pl-3 pr-2.5 text-[14.5px]'} ${g.items.length ? 'mt-1.5' : ''}`}>
                                                    <Icon name="plus" className="size-[18px] shrink-0" />
                                                    {!slim && g.action.label}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </nav>

                <div className={`relative flex items-center gap-1 border-t border-white/15 p-3 ${slim ? 'flex-col px-2' : ''}`}>
                    <NavLink to="/admin/account" {...tipProps('My account')}
                        className={({ isActive }) => `flex min-w-0 items-center gap-3 rounded-xl p-2 transition-colors ${slim ? '' : 'flex-1'} ${isActive ? 'bg-white/15' : 'hover:bg-white/10'}`}>
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent text-sm font-extrabold text-ink">{initials(user.name)}</span>
                        {!slim && (
                            <span className="min-w-0">
                                <span className="block truncate text-[15px] font-bold leading-tight">{user.name}</span>
                                <span className="block truncate text-[13px] text-white/60">{user.role === 'org_admin' ? 'Administrator' : 'Content editor'}</span>
                            </span>
                        )}
                    </NavLink>
                    <button type="button" onClick={onLogout} {...tipProps('Sign out')} aria-label="Sign out" title={slim ? undefined : 'Sign out'}
                        className="grid size-10 shrink-0 place-items-center rounded-xl text-white/70 transition-colors hover:bg-white/10 hover:text-white">
                        <Icon name="logout" className="size-5" />
                    </button>
                </div>
            </aside>

            {/* One shared tooltip, outside the scrolling menu so it isn't clipped */}
            {slim && tip && (
                <div role="tooltip" className="pointer-events-none fixed z-50 -translate-y-1/2 whitespace-nowrap rounded-lg bg-ink px-3 py-1.5 text-sm font-medium text-white shadow-lg"
                    style={{ top: tip.top, left: SIDEBAR_SLIM + 6 }}>
                    <span aria-hidden="true" className="absolute -left-1 top-1/2 size-2 -translate-y-1/2 rotate-45 bg-ink" />
                    {tip.label}
                </div>
            )}
        </>
    );
}
