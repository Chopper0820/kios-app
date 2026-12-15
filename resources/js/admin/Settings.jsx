import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import Icon from '../components/Icon';
import { ImageInput } from './fields';
import { useAuth } from './AdminApp';

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-brand';

const TYPE_NAMES = {
    announcements: 'Announcements', services: 'Services', offices: 'Offices',
    events: 'Events', faqs: 'FAQs', pages: 'Pages',
};

/** Inline "add a section" panel. Not a nested <form>: it lives inside the settings form. */
function AddSection({ icons, onAdded, openSignal }) {
    const empty = { label_en: '', label_fil: '', description_en: '', description_fil: '', icon: 'file' };
    const [open, setOpen] = useState(!!openSignal);
    const boxRef = useRef(null);

    // The sidebar's "Add section" link opens this panel and brings it into view.
    useEffect(() => {
        if (!openSignal) return;
        setOpen(true);
        requestAnimationFrame(() => {
            boxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            boxRef.current?.querySelector('input')?.focus({ preventScroll: true });
        });
    }, [openSignal]);
    const [f, setF] = useState(empty);
    const [errors, setErrors] = useState({});
    const [busy, setBusy] = useState(false);

    const save = async () => {
        setBusy(true); setErrors({});
        try {
            const section = await api('/admin/sections', { method: 'POST', body: f });
            onAdded(section);
            setF(empty);
            setOpen(false);
        } catch (e) {
            setErrors(e.errors && Object.keys(e.errors).length ? e.errors : { label_en: [e.message] });
        } finally {
            setBusy(false);
        }
    };

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-line py-3.5 font-bold text-brand hover:border-brand hover:bg-paper">
                <Icon name="plus" className="size-5" />Add section
            </button>
        );
    }

    const field = (k, label, placeholder) => (
        <div>
            <label htmlFor={`new-${k}`} className="mb-1.5 block text-sm font-medium">{label}</label>
            <input id={`new-${k}`} value={f[k]} placeholder={placeholder} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={input} />
            {errors[k] && <p className="mt-1 text-sm text-danger">{errors[k][0]}</p>}
        </div>
    );

    return (
        <div ref={boxRef} className="mt-4 scroll-mb-24 rounded-xl bg-paper p-5 ring-1 ring-line">
            <h3 className="font-bold">New section</h3>
            <p className="text-sm text-ink-soft">Shows on the kiosk home screen. You add its pages from the admin menu afterwards.</p>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
                {field('label_en', 'Name (English) *', 'e.g. Downloadable Forms')}
                {field('label_fil', 'Name (Filipino)', 'e.g. Mga Form')}
                {field('description_en', 'Short description (English)', 'e.g. Forms you can download or request')}
                {field('description_fil', 'Short description (Filipino)', '')}
            </div>
            <fieldset className="mt-4">
                <legend className="mb-2 text-sm font-medium">Icon</legend>
                <div className="flex flex-wrap gap-2">
                    {icons.map((name) => (
                        <button key={name} type="button" onClick={() => setF({ ...f, icon: name })} aria-pressed={f.icon === name} aria-label={`Icon: ${name}`}
                            className={`grid size-11 place-items-center rounded-xl ring-1 transition-colors ${f.icon === name ? 'bg-brand text-white ring-brand' : 'bg-white text-brand ring-line hover:ring-brand'}`}>
                            <Icon name={name} className="size-5" />
                        </button>
                    ))}
                </div>
            </fieldset>
            <div className="mt-5 flex justify-end gap-3">
                <button type="button" onClick={() => { setOpen(false); setErrors({}); }} className="rounded-lg px-4 py-2.5 font-medium hover:bg-white">Cancel</button>
                <button type="button" onClick={save} disabled={busy || !f.label_en.trim()} className="rounded-lg bg-brand px-5 py-2.5 font-bold text-white disabled:opacity-50">
                    {busy ? 'Adding…' : 'Add section'}
                </button>
            </div>
        </div>
    );
}

export default function Settings() {
    const { refresh } = useAuth();
    const location = useLocation();
    const [params] = useSearchParams();
    // Changes on every click of the sidebar link, even when already on this page.
    const addSignal = params.get('add') === 'section' ? location.key : null;
    const [s, setS] = useState(null);
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => { api('/admin/settings').then(setS).catch((e) => setNotice(e.message)); }, []);
    if (!s) return <p className="text-ink-soft">{notice || 'Loading…'}</p>;

    const org = (k, v) => setS({ ...s, organization: { ...s.organization, [k]: v } });
    const set = (k, v) => setS({ ...s, settings: { ...s.settings, [k]: v } });
    const mod = (i, k, v) => set('modules', s.settings.modules.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
    const move = (i, dir) => {
        const list = [...s.settings.modules];
        const j = i + dir;
        if (j < 0 || j >= list.length) return;
        [list[i], list[j]] = [list[j], list[i]];
        set('modules', list);
    };
    const err = (k) => errors[k]?.[0];

    const removeSection = async (m) => {
        if (!window.confirm(`Delete the "${m.label_en}" section? Its pages will move to the About section, so nothing is lost.`)) return;
        try {
            const res = await api(`/admin/sections/${m.key.slice(7)}`, { method: 'DELETE' });
            set('modules', s.settings.modules.filter((x) => x.key !== m.key));
            refresh();
            setNotice(res.pages_moved ? `Section deleted. ${res.pages_moved} page(s) moved to About.` : 'Section deleted.');
        } catch (e) {
            setNotice(e.message);
        }
    };

    const save = async (e) => {
        e.preventDefault();
        setBusy(true); setErrors({}); setNotice('');
        try {
            const o = s.organization;
            const res = await api('/admin/settings', {
                method: 'PUT',
                body: {
                    organization: {
                        name: o.name, short_name: o.short_name || null, tagline: o.tagline || null, logo_path: o.logo_path || null,
                        primary_color: o.primary_color, secondary_color: o.secondary_color, address: o.address || null,
                        contact_phone: o.contact_phone || null, contact_email: o.contact_email || null, website: o.website || null,
                    },
                    settings: s.settings,
                },
            });
            setS(res);
            await refresh();
            setNotice('Settings saved. Kiosks will update within 30 seconds.');
        } catch (ex) {
            setErrors(ex.errors || {});
            setNotice(Object.keys(ex.errors || {}).length ? 'Some fields need attention.' : ex.message);
        } finally {
            setBusy(false);
        }
    };

    const Field = ({ label, k, type = 'text', help }) => (
        <div>
            <label htmlFor={k} className="mb-1.5 block font-medium">{label}</label>
            <input id={k} type={type} value={s.organization[k] ?? ''} onChange={(e) => org(k, e.target.value)} className={input} />
            {(err(`organization.${k}`) || help) && <p className={`mt-1 text-sm ${err(`organization.${k}`) ? 'text-danger' : 'text-ink-soft'}`}>{err(`organization.${k}`) || help}</p>}
        </div>
    );

    return (
        <form onSubmit={save} className="mx-auto max-w-4xl space-y-8 pb-24">
            <div>
                <h1 className="text-2xl font-bold">Branding & sections</h1>
                <p className="text-ink-soft">Set how your kiosk looks, and choose which sections visitors see.</p>
            </div>

            <section className="space-y-4 rounded-xl bg-white p-6 ring-1 ring-line">
                <h2 className="text-lg font-bold">Organization</h2>
                <div className="grid gap-4 md:grid-cols-2">
                    {Field({ label: 'Full name', k: 'name' })}
                    {Field({ label: 'Short name', k: 'short_name', help: 'Shown large on the kiosk, e.g. "DepEd MIMAROPA".' })}
                    {Field({ label: 'Tagline', k: 'tagline', help: 'e.g. "Regional Office" or "Visitor Information".' })}
                    {Field({ label: 'Phone', k: 'contact_phone' })}
                    {Field({ label: 'Email', k: 'contact_email', type: 'email' })}
                    {Field({ label: 'Website', k: 'website', type: 'url' })}
                </div>
                {Field({ label: 'Address', k: 'address' })}
                <div>
                    <span className="mb-1.5 block font-medium">Logo</span>
                    <ImageInput id="logo" value={s.organization.logo_path} onChange={(v) => org('logo_path', v)} />
                </div>
                <div className="flex flex-wrap gap-6">
                    {[['primary_color', 'Main color'], ['secondary_color', 'Highlight color']].map(([k, label]) => (
                        <label key={k} className="flex items-center gap-3">
                            <input type="color" value={s.organization[k]} onChange={(e) => org(k, e.target.value)} className="h-11 w-14 cursor-pointer rounded border border-line" />
                            <span><span className="block font-medium">{label}</span><span className="text-sm text-ink-soft">{s.organization[k]}</span></span>
                        </label>
                    ))}
                </div>
            </section>

            <section className="space-y-4 rounded-xl bg-white p-6 ring-1 ring-line">
                <h2 className="text-lg font-bold">Kiosk behavior</h2>
                <div className="grid gap-4 md:grid-cols-2">
                    <div>
                        <label htmlFor="welcome_en" className="mb-1.5 block font-medium">Welcome message (English)</label>
                        <input id="welcome_en" value={s.settings.welcome_en ?? ''} onChange={(e) => set('welcome_en', e.target.value)} className={input} />
                    </div>
                    <div>
                        <label htmlFor="welcome_fil" className="mb-1.5 block font-medium">Welcome message (Filipino)</label>
                        <input id="welcome_fil" value={s.settings.welcome_fil ?? ''} onChange={(e) => set('welcome_fil', e.target.value)} className={input} />
                    </div>
                    <div>
                        <label htmlFor="default_language" className="mb-1.5 block font-medium">Starting language</label>
                        <select id="default_language" value={s.settings.default_language} onChange={(e) => set('default_language', e.target.value)} className={input}>
                            <option value="en">English</option>
                            <option value="fil">Filipino</option>
                        </select>
                    </div>
                    <div>
                        <label htmlFor="idle" className="mb-1.5 block font-medium">Return to home screen after</label>
                        <div className="flex items-center gap-2">
                            <input id="idle" type="number" min="20" max="900" value={s.settings.idle_timeout_seconds}
                                onChange={(e) => set('idle_timeout_seconds', Number(e.target.value))} className={`${input} max-w-28`} />
                            <span className="text-ink-soft">seconds without a tap</span>
                        </div>
                        {err('settings.idle_timeout_seconds') && <p className="mt-1 text-sm text-danger">{err('settings.idle_timeout_seconds')}</p>}
                    </div>
                </div>
            </section>

            <section className="rounded-xl bg-white p-6 ring-1 ring-line">
                <h2 className="text-lg font-bold">Sections</h2>
                <p className="text-ink-soft">Turn sections on or off and rename them to match your organization. The order here is the order on the kiosk home screen.</p>
                <div className="mt-4 hidden grid-cols-[2.5rem_9rem_1fr_1fr_6.5rem] gap-3 px-1 text-sm text-ink-soft md:grid">
                    <span>Show</span><span>Type</span><span>Name (English)</span><span>Name (Filipino)</span><span className="text-right">Order</span>
                </div>
                <ul className="mt-1 divide-y divide-line">
                    {s.settings.modules.map((m, i) => (
                        <li key={m.key} className={`grid items-center gap-3 py-3 md:grid-cols-[2.5rem_9rem_1fr_1fr_6.5rem] ${m.enabled ? '' : 'opacity-60'}`}>
                            <input type="checkbox" checked={m.enabled} onChange={(e) => mod(i, 'enabled', e.target.checked)}
                                aria-label={`Show ${m.label_en} on the kiosk`} className="size-5 accent-[var(--color-brand)]" />
                            <span className="flex min-w-0 items-center gap-2">
                                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand"><Icon name={m.icon} className="size-[18px]" /></span>
                                <span className="truncate text-sm text-ink-soft">{m.custom ? 'Custom' : TYPE_NAMES[m.key] || m.key}</span>
                            </span>
                            <input aria-label={`${m.label_en} name in English`} value={m.label_en} onChange={(e) => mod(i, 'label_en', e.target.value)} className={input} />
                            <input aria-label={`${m.label_en} name in Filipino`} value={m.label_fil} onChange={(e) => mod(i, 'label_fil', e.target.value)} className={input} />
                            <div className="flex justify-end gap-0.5">
                                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="rounded-md p-2 hover:bg-paper disabled:opacity-30">
                                    <Icon name="chevron" className="size-5 -rotate-90" />
                                </button>
                                <button type="button" onClick={() => move(i, 1)} disabled={i === s.settings.modules.length - 1} aria-label="Move down" className="rounded-md p-2 hover:bg-paper disabled:opacity-30">
                                    <Icon name="chevron" className="size-5 rotate-90" />
                                </button>
                                {m.custom && (
                                    <button type="button" onClick={() => removeSection(m)} aria-label={`Delete ${m.label_en}`} className="rounded-md p-2 text-ink-soft hover:bg-danger/10 hover:text-danger">
                                        <Icon name="trash" className="size-5" />
                                    </button>
                                )}
                            </div>
                        </li>
                    ))}
                </ul>

                <AddSection icons={s.settings.icons || []} openSignal={addSignal} onAdded={(section) => {
                    set('modules', [...s.settings.modules, {
                        key: `custom:${section.id}`, enabled: true, custom: true, icon: section.icon,
                        label_en: section.label_en, label_fil: section.label_fil || section.label_en,
                    }]);
                    refresh();
                    setNotice(`"${section.label_en}" added. Open it from the menu on the left to add pages.`);
                }} />
            </section>

            <div className="fixed inset-x-0 bottom-0 border-t border-line bg-white/95 backdrop-blur" style={{ left: 'var(--sidebar-w, 0px)' }}>
                <div className="mx-auto flex max-w-4xl items-center justify-end gap-4 px-5 py-3">
                    {notice && <p role="status" className={`mr-auto ${Object.keys(errors).length ? 'text-danger' : 'text-ok'}`}>{notice}</p>}
                    <button type="submit" disabled={busy} className="rounded-lg bg-brand px-5 py-2.5 font-bold text-white disabled:opacity-60">
                        {busy ? 'Saving…' : 'Save settings'}
                    </button>
                </div>
            </div>
        </form>
    );
}
