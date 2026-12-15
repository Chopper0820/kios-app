import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { api, token } from '../lib/api';
import Icon from '../components/Icon';
import Login from './Login';
import Dashboard from './Dashboard';
import ResourcePage from './ResourcePage';
import Settings from './Settings';
import Account from './Account';
import { RESOURCES, sectionResource } from './resources';
import Sidebar, { SIDEBAR_SLIM, SIDEBAR_WIDE, useSlimSidebar, useWideScreen } from './Sidebar';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export default function AdminApp() {
    const [user, setUser] = useState(null);
    const [checking, setChecking] = useState(!!token.get());

    const refresh = useCallback(async () => {
        if (!token.get()) { setUser(null); setChecking(false); return; }
        try { setUser(await api('/admin/me')); } catch { setUser(null); } finally { setChecking(false); }
    }, []);

    useEffect(() => { refresh(); }, [refresh]);
    useEffect(() => {
        const onUnauth = () => setUser(null);
        window.addEventListener('admin:unauthorized', onUnauth);
        return () => window.removeEventListener('admin:unauthorized', onUnauth);
    }, []);

    const logout = async () => {
        try { await api('/admin/logout', { method: 'POST' }); } catch { /* token may already be gone */ }
        token.set(null);
        setUser(null);
    };

    if (checking) return <div className="grid h-full place-items-center text-ink-soft">Loading…</div>;

    return (
        <AuthContext.Provider value={{ user, setUser, refresh, logout }}>
            <div style={{
                '--color-brand': user?.organization?.primary_color || '#0b3b8c',
                '--color-accent': user?.organization?.secondary_color || '#f2b705',
            }} className="h-full">
                <Routes>
                    <Route path="login" element={user ? <Navigate to="/admin" replace /> : <Login />} />
                    <Route path="*" element={user ? <Shell /> : <Navigate to="/admin/login" replace />} />
                </Routes>
            </div>
        </AuthContext.Provider>
    );
}

function Shell() {
    const { user, logout } = useAuth();
    const isAdmin = user.role === 'org_admin';
    const wide = useWideScreen();
    const [slim, setSlim] = useSlimSidebar();
    const [mobileOpen, setMobileOpen] = useState(false);
    const modules = Object.fromEntries((user.modules || []).map((m) => [m.key, m]));

    // Content sections follow the organization's own labels and on/off switches.
    const contentLinks = Object.entries(RESOURCES)
        .filter(([key, r]) => !r.adminOnly && (r.always || modules[r.module ?? key]?.enabled))
        .map(([key, r]) => ({ to: `/admin/${key}`, label: modules[key]?.label_en || r.label, icon: r.icon }));
    // Custom sections the organization created get their own sub-menu (listed even when
    // hidden on the kiosk, so pages can be prepared before switching them on).
    const customModules = (user.modules || []).filter((m) => m.custom);

    const groups = [
        { id: 'content', label: 'Kiosk content', items: contentLinks },
        {
            id: 'custom', label: 'Custom sections', sub: true,
            items: customModules.map((m) => ({ to: `/admin/section/${m.key.slice(7)}`, label: m.label_en, icon: m.icon, hidden: !m.enabled })),
            action: isAdmin ? { to: '/admin/settings?add=section', label: 'Add section' } : null,
        },
        ...(isAdmin ? [{
            id: 'admin', label: 'Administration',
            items: [['kiosks', 'Kiosk devices', 'monitor'], ['users', 'Staff accounts', 'users'], ['settings', 'Branding & sections', 'gear']]
                .map(([k, label, icon]) => ({ to: `/admin/${k}`, label, icon })),
        }] : []),
    ];

    const sidebarWidth = wide ? (slim ? SIDEBAR_SLIM : SIDEBAR_WIDE) : 0;

    return (
        <div className="grid min-h-full transition-[grid-template-columns] duration-200 ease-out"
            style={{ '--sidebar-w': `${sidebarWidth}px`, gridTemplateColumns: wide ? `${sidebarWidth}px minmax(0,1fr)` : 'minmax(0,1fr)' }}>
            <Sidebar org={user.organization} user={user} groups={groups} onLogout={logout}
                slim={slim} setSlim={setSlim} wide={wide} mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

            {!wide && (
                <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-line bg-white/95 px-4 py-3 backdrop-blur">
                    <button type="button" onClick={() => setMobileOpen(true)} aria-label="Open menu" aria-expanded={mobileOpen}
                        className="grid size-10 place-items-center rounded-lg text-ink hover:bg-paper">
                        <Icon name="menu" className="size-6" />
                    </button>
                    <p className="truncate font-bold">{user.organization.short_name || user.organization.name}</p>
                </header>
            )}

            <main className="min-w-0 p-5 md:p-8">
                <Routes>
                    <Route index element={<Dashboard />} />
                    {Object.entries(RESOURCES).map(([key, r]) => (
                        (!r.adminOnly || isAdmin) && (
                            <Route key={key} path={key} element={<ResourcePage key={key} resourceKey={key} config={r} label={modules[key]?.label_en || r.label} />} />
                        )
                    ))}
                    {customModules.map((m) => (
                        <Route key={m.key} path={`section/${m.key.slice(7)}`}
                            element={<ResourcePage key={m.key} resourceKey={m.key} config={sectionResource(m)} label={m.label_en} />} />
                    ))}
                    {isAdmin && <Route path="settings" element={<Settings />} />}
                    <Route path="account" element={<Account />} />
                    <Route path="*" element={<Navigate to="/admin" replace />} />
                </Routes>
            </main>
        </div>
    );
}
