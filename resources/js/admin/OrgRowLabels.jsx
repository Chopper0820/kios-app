import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import Icon from '../components/Icon';

/**
 * Row labels on the kiosk org chart ("Staff units", "Functional divisions", ...).
 * Each label is stored on the units in that row; renaming here updates them all.
 */
export default function OrgRowLabels({ rows, onSaved }) {
    // One entry per distinct English label, in chart order.
    const groups = [];
    for (const u of rows || []) {
        if (!u.group_en || groups.some((g) => g.from === u.group_en)) continue;
        groups.push({ from: u.group_en, fil: u.group_fil || '', layout: u.group_layout || 'row', count: rows.filter((r) => r.group_en === u.group_en).length });
    }
    if (!groups.length) return null;

    return (
        <section className="mt-5 rounded-xl bg-white p-5 ring-1 ring-line">
            <h2 className="flex items-center gap-2 text-lg font-bold"><Icon name="orgchart" className="size-5 text-brand" />Row labels</h2>
            <p className="mt-1 text-ink-soft">The gold labels between rows on the kiosk chart. Changes apply to every unit in that row.</p>
            <ul className="mt-4 divide-y divide-line">
                {groups.map((g) => <RowLabel key={g.from} group={g} onSaved={onSaved} />)}
            </ul>
        </section>
    );
}

function RowLabel({ group, onSaved }) {
    const [en, setEn] = useState(group.from);
    const [fil, setFil] = useState(group.fil);
    const [layout, setLayout] = useState(group.layout);
    const [state, setState] = useState(''); // '' | saving | saved | error message
    useEffect(() => { setEn(group.from); setFil(group.fil); setLayout(group.layout); }, [group.from, group.fil, group.layout]);

    const changed = en.trim() !== group.from || fil.trim() !== group.fil || layout !== group.layout;
    const save = async (e) => {
        e.preventDefault();
        if (!en.trim()) return;
        setState('saving');
        try {
            await api('/admin/org-units/rename-row', { method: 'POST', body: { from: group.from, group_en: en.trim(), group_fil: fil.trim() || null, group_layout: layout } });
            setState('saved');
            onSaved();
        } catch (err) {
            setState(err.message);
        }
    };

    const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';
    return (
        <li className="py-3 first:pt-0 last:pb-0">
            <form onSubmit={save} className="grid items-end gap-3 md:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">English <span className="font-normal text-ink-soft">· {group.count} {group.count === 1 ? 'unit' : 'units'}</span></span>
                    <input className={input} value={en} maxLength={80} required onChange={(e) => { setEn(e.target.value); setState(''); }} />
                </label>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Filipino <span className="font-normal text-ink-soft">(optional)</span></span>
                    <input className={input} value={fil} maxLength={80} onChange={(e) => { setFil(e.target.value); setState(''); }} />
                </label>
                <label className="block">
                    <span className="mb-1 block text-sm font-medium">Place on chart</span>
                    <select className={input} value={layout} onChange={(e) => { setLayout(e.target.value); setState(''); }}>
                        <option value="row">Row below the line</option>
                        <option value="side">Branch to the left of the line</option>
                    </select>
                </label>
                <button type="submit" disabled={!changed || state === 'saving'}
                    className="min-h-10 rounded-lg bg-brand px-4 font-bold text-white disabled:opacity-40">
                    {state === 'saving' ? 'Saving…' : 'Save row'}
                </button>
            </form>
            {state === 'saved' && <p className="mt-1.5 text-sm text-ok">Saved. Kiosks update within a minute.</p>}
            {state && !['saving', 'saved'].includes(state) && <p className="mt-1.5 text-sm text-danger">{state}</p>}
        </li>
    );
}
