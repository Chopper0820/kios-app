import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../lib/api';
import Icon from '../components/Icon';
import { FieldInput } from './fields';
import { useAuth } from './AdminApp';
import OrgRowLabels from './OrgRowLabels';
import OrgPosts from './OrgPosts';
import CalendarPanel from './CalendarPanel';

const get = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);

const fieldNames = (f) => (f.bi ? [`${f.name}_en`, `${f.name}_fil`] : [f.name]);

function emptyForm(fields) {
    const form = {};
    fields.forEach((f) => fieldNames(f).forEach((n) => {
        form[n] = f.type === 'checkbox' ? (f.default ?? false) : f.type === 'lines' ? [] : (f.default ?? '');
    }));
    return form;
}

function toForm(record, fields) {
    const form = emptyForm(fields);
    fields.forEach((f) => fieldNames(f).forEach((n) => {
        if (f.type === 'password') return;
        const v = record[n];
        if (v !== undefined && v !== null) form[n] = v;
    }));
    return form;
}

/** Convert form state to the API payload. */
function toPayload(form, fields) {
    const out = {};
    fields.forEach((f) => fieldNames(f).forEach((n) => {
        let v = form[n];
        if (f.type === 'password' && !v) return;
        if (f.type === 'lines') v = (v || []).map((s) => s.trim()).filter(Boolean);
        if (f.type === 'datetime') v = v ? new Date(v).toISOString() : null;
        if (f.type === 'number') v = v === '' || v == null ? null : Number(v);
        if (f.type === 'select' && f.source) v = v === '' ? null : Number(v);
        if (typeof v === 'string' && v.trim() === '' && f.type !== 'select') v = null;
        out[n] = v;
    }));
    return out;
}

function Cell({ value, kind, row }) {
    if (kind === 'bool') {
        return value
            ? <span className="inline-flex items-center gap-1 text-ok"><Icon name="check" className="size-4" strokeWidth={3} />Yes</span>
            : <span className="text-ink-soft">No</span>;
    }
    if (kind === 'date' || kind === 'datetime') {
        if (!value) return <span className="text-ink-soft">—</span>;
        return new Intl.DateTimeFormat('en-PH', kind === 'date' ? { dateStyle: 'medium' } : { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
    }
    if (kind === 'schedule') {
        // Say what the kiosk is doing with this item right now, not just the publish flag.
        const now = Date.now();
        const [label, cls] = !row.is_published ? ['Off', 'bg-paper text-ink-soft']
            : row.starts_at && new Date(row.starts_at) > now ? [`Starts ${new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(row.starts_at))}`, 'bg-accent/20 text-ink']
            : row.ends_at && new Date(row.ends_at) < now ? ['Ended', 'bg-paper text-ink-soft']
            : ['Playing now', 'bg-ok/10 text-ok'];
        return <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-sm font-medium ${cls}`}>{label}</span>;
    }
    if (kind === 'person') {
        // Round photo (or initials) next to the name, as on the kiosk chart.
        const initials = (value || '').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
        if (!value) {
            return (
                <span className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-full border border-dashed border-ink-soft/50 text-ink-soft"><Icon name="person" className="size-5" /></span>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-sm font-medium text-amber-900">Vacant</span>
                </span>
            );
        }
        return (
            <span className="flex items-center gap-3">
                {row.image_url
                    ? <img src={row.image_url} alt="" className="size-10 shrink-0 rounded-full object-cover ring-2 ring-accent/60" />
                    : <span className="grid size-10 shrink-0 place-items-center rounded-full bg-brand/10 text-sm font-bold text-brand">{initials}</span>}
                <span className="font-medium">{value}</span>
            </span>
        );
    }
    if (kind === 'source') {
        return value === 'google'
            ? <span className="inline-flex items-center gap-1.5 rounded-full bg-brand/10 px-2.5 py-0.5 text-sm font-medium text-brand"><Icon name="calendar" className="size-4" />Google Calendar</span>
            : <span className="text-ink-soft">Added here</span>;
    }
    if (kind === 'role')return value === 'org_admin' ? 'Administrator' : 'Content editor';
    if (kind === 'kioskLink') {
        return (
            <a href={`/kiosk/${value}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                className="inline-flex items-center gap-1 font-medium text-brand underline-offset-2 hover:underline">
                Open kiosk<Icon name="external" className="size-4" />
            </a>
        );
    }
    if (kind === 'placement') {
        const label = { kiosk: 'Touchscreen', display: 'Second screen', both: 'Both screens' }[value] ?? 'Touchscreen';
        return (
            <span className="flex flex-col gap-0.5">
                <span>{label}</span>
                {value !== 'kiosk' && (
                    <a href={`/display/${row.kiosk_code}`} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 text-sm font-medium text-brand underline-offset-2 hover:underline">
                        Open second screen<Icon name="external" className="size-4" />
                    </a>
                )}
            </span>
        );
    }
    return value ?? <span className="text-ink-soft">—</span>;
}

export default function ResourcePage({ resourceKey, config, label }) {
    const { refresh } = useAuth();
    const [rows, setRows] = useState(null);
    const [error, setError] = useState('');
    const [query, setQuery] = useState('');
    const [editing, setEditing] = useState(null); // null | 'new' | record
    const [options, setOptions] = useState({});

    const load = async () => {
        try { setRows(await api(`/admin/${config.endpoint}${config.query || ''}`)); setError(''); } catch (e) { setError(e.message); setRows([]); }
    };

    useEffect(() => {
        load();
        // Load options for select fields that come from other endpoints.
        config.fields.filter((f) => f.source).forEach(async (f) => {
            try {
                const list = await api(`/admin/${f.source}`);
                setOptions((o) => ({ ...o, [f.name]: list.map((x) => [String(x.id), f.optionLabel(x)]) }));
            } catch { /* leave empty */ }
        });
    }, [resourceKey]); // eslint-disable-line react-hooks/exhaustive-deps

    const filtered = useMemo(() => {
        if (!rows) return [];
        const q = query.trim().toLowerCase();
        if (!q) return rows;
        return rows.filter((r) => config.columns.some(([path]) => String(get(r, path) ?? '').toLowerCase().includes(q)));
    }, [rows, query, config]);

    const remove = async (row) => {
        if (!window.confirm(`Delete this ${config.singular}? Kiosks will stop showing it.`)) return;
        try { await api(`/admin/${config.endpoint}/${row.id}`, { method: 'DELETE' }); load(); } catch (e) { alert(e.message); }
    };

    return (
        <div className="mx-auto max-w-6xl">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-2xl font-bold">{label}</h1>
                <button type="button" onClick={() => setEditing('new')}
                    className="inline-flex items-center gap-2 rounded-lg bg-brand px-4 py-2.5 font-bold text-white">
                    <Icon name="plus" className="size-5" />Add {config.singular}
                </button>
            </div>
            {config.intro && <p className="mt-2 max-w-3xl text-ink-soft">{config.intro}</p>}
            {config.panel === 'orgRows' && <OrgRowLabels rows={rows} onSaved={load} />}
            {config.panel === 'calendar' && <CalendarPanel onSynced={load} />}

            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={`Filter ${label.toLowerCase()}`}
                aria-label={`Filter ${label}`}
                className="mt-5 w-full max-w-sm rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-brand" />

            {error && <p role="alert" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-danger">{error}</p>}

            <div className="mt-4 overflow-x-auto rounded-xl bg-white ring-1 ring-line">
                <table className="w-full text-left text-[15px]">
                    <thead className="border-b border-line bg-paper/60 text-sm text-ink-soft">
                        <tr>
                            {config.columns.map(([path, head]) => <th key={head} className="px-4 py-3 font-medium">{head}</th>)}
                            <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-line">
                        {rows === null && <tr><td colSpan={99} className="px-4 py-8 text-center text-ink-soft">Loading…</td></tr>}
                        {rows !== null && !filtered.length && (
                            <tr><td colSpan={99} className="px-4 py-10 text-center text-ink-soft">
                                {query ? 'Nothing matches that filter.' : `No ${label.toLowerCase()} yet. Add the first one so it shows on the kiosk.`}
                            </td></tr>
                        )}
                        {filtered.map((row) => (
                            <tr key={row.id} className="cursor-pointer hover:bg-paper/60" onClick={() => setEditing(row)}>
                                {config.columns.map(([path, head, kind]) => (
                                    <td key={head} className="max-w-xs truncate px-4 py-3"><Cell value={get(row, path)} kind={kind} row={row} /></td>
                                ))}
                                <td className="whitespace-nowrap px-4 py-3 text-right">
                                    <button type="button" aria-label="Edit" onClick={(e) => { e.stopPropagation(); setEditing(row); }} className="rounded-md p-1.5 text-ink-soft hover:bg-paper hover:text-ink">
                                        <Icon name="edit" className="size-5" />
                                    </button>
                                    <button type="button" aria-label="Delete" onClick={(e) => { e.stopPropagation(); remove(row); }} className="rounded-md p-1.5 text-ink-soft hover:bg-danger/10 hover:text-danger">
                                        <Icon name="trash" className="size-5" />
                                    </button>
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>

            {editing && (
                <EditDrawer config={config} record={editing === 'new' ? null : editing} options={options} rows={rows || []}
                    onClose={() => setEditing(null)}
                    onSaved={() => { setEditing(null); load(); if (resourceKey === 'users') refresh(); }} />
            )}
        </div>
    );
}

function EditDrawer({ config, record, options, rows, onClose, onSaved }) {
    const [form, setForm] = useState(() => (record ? toForm(record, config.fields) : emptyForm(config.fields)));
    const [errors, setErrors] = useState({});
    const [message, setMessage] = useState('');
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [onClose]);

    const save = async (e) => {
        e.preventDefault();
        setBusy(true); setErrors({}); setMessage('');
        try {
            const body = { ...toPayload(form, config.fields), ...(config.fixed || {}) };
            if (record) await api(`/admin/${config.endpoint}/${record.id}`, { method: 'PUT', body });
            else await api(`/admin/${config.endpoint}`, { method: 'POST', body });
            onSaved();
        } catch (err) {
            setErrors(err.errors || {});
            setMessage(Object.keys(err.errors || {}).length ? 'Some fields need attention.' : err.message);
        } finally {
            setBusy(false);
        }
    };

    // config.derive(name, value, form, { rows, record }) may fill in other fields (e.g. display order after "Belongs under").
    const set = (name, value) => setForm((f) => {
        const next = { ...f, [name]: value };
        return config.derive ? { ...next, ...(config.derive(name, value, next, { rows, record }) || {}) } : next;
    });
    const errorFor = (name) => Object.entries(errors).find(([k]) => k === name || k.startsWith(`${name}.`))?.[1]?.[0];

    return (
        <div className="fixed inset-0 z-50 flex justify-end bg-ink/40" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <form onSubmit={save} role="dialog" aria-modal="true" aria-label={record ? `Edit ${config.singular}` : `Add ${config.singular}`}
                className="flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-line px-6 py-4">
                    <h2 className="text-xl font-bold">{record ? `Edit ${config.singular}` : `Add ${config.singular}`}</h2>
                    <button type="button" onClick={onClose} className="rounded-lg px-3 py-1.5 text-ink-soft hover:bg-paper">Close</button>
                </div>

                <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
                    {config.notice?.(record) && <p role="note" className="flex items-start gap-2 rounded-lg bg-brand/5 p-3 text-brand ring-1 ring-brand/20"><Icon name="calendar" className="mt-0.5 size-5 shrink-0" />{config.notice(record)}</p>}
                    {config.fields.map((f) => (
                        f.bi ? (
                            <fieldset key={f.name}>
                                <legend className="font-medium">{f.label}{f.required && <span className="text-danger"> *</span>}</legend>
                                <div className="mt-1.5 grid gap-3 md:grid-cols-2">
                                    {['en', 'fil'].map((lng) => (
                                        <div key={lng}>
                                            <span className="mb-1 block text-sm text-ink-soft">{lng === 'en' ? 'English' : 'Filipino (optional)'}</span>
                                            <FieldInput field={lng === 'en' ? f : { ...f, help: undefined }} name={`${f.name}_${lng}`} value={form[`${f.name}_${lng}`]} onChange={set}
                                                required={f.required && lng === 'en'} error={errorFor(`${f.name}_${lng}`)} />
                                        </div>
                                    ))}
                                </div>
                            </fieldset>
                        ) : (
                            <div key={f.name}>
                                {f.type !== 'checkbox' && (
                                    <label htmlFor={f.name} className="mb-1.5 block font-medium">{f.label}{f.required && <span className="text-danger"> *</span>}</label>
                                )}
                                <FieldInput field={f} name={f.name} value={form[f.name]} onChange={set} options={f.options || options[f.name] || []}
                                    required={f.required} error={errorFor(f.name)} />
                            </div>
                        )
                    ))}
                    {config.panel === 'orgRows' && record && <OrgPosts unitId={record.id} />}
                </div>

                <div className="flex items-center justify-end gap-3 border-t border-line px-6 py-4">
                    {message && <p role="alert" className="mr-auto text-danger">{message}</p>}
                    <button type="button" onClick={onClose} className="rounded-lg px-4 py-2.5 font-medium hover:bg-paper">Cancel</button>
                    <button type="submit" disabled={busy} className="rounded-lg bg-brand px-5 py-2.5 font-bold text-white disabled:opacity-60">
                        {busy ? 'Saving…' : record ? 'Save changes' : `Add ${config.singular}`}
                    </button>
                </div>
            </form>
        </div>
    );
}
