import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../lib/api';
import Icon from '../components/Icon';

/**
 * "Posts in this unit" inside the Edit unit drawer: the unit's head posts and its
 * staff posts (or vacancies), with one-click "Add another" for a second post of
 * the same kind (e.g. a second Assistant Superintendent, another Computer
 * Programmer II). Changes save immediately; names and photos go under Officials.
 *
 * Lives inside the drawer's <form>, so it uses plain buttons, not a nested form.
 */
export default function OrgPosts({ unitId }) {
    const [posts, setPosts] = useState(null);
    const [title, setTitle] = useState('');
    const [state, setState] = useState(''); // '' | busy | error message

    const load = useCallback(async () => {
        const all = await api('/admin/org-officials');
        setPosts(all.filter((o) => o.org_unit_id === unitId));
    }, [unitId]);
    useEffect(() => { load().catch((e) => setState(e.message)); }, [load]);

    const add = async (position, isStaff) => {
        if (!position.trim()) return;
        setState('busy');
        try {
            await api('/admin/org-officials', { method: 'POST', body: { org_unit_id: unitId, position_en: position.trim(), name: null, is_staff: isStaff, is_published: true } });
            setTitle('');
            setState('');
            await load();
        } catch (e) {
            setState(e.message);
        }
    };

    const busy = state === 'busy';
    const kinds = [...new Set((posts || []).map((p) => p.position_en).filter(Boolean))];
    const group = (label, list) => list.length > 0 && (
        <>
            <li className="bg-paper/70 px-3 py-1.5 text-sm font-bold text-ink-soft">{label}</li>
            {list.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                    <span className="min-w-0 flex-1">
                        <span className="block font-medium">{p.position_en || 'No position (add one under Officials)'}</span>
                        <span className={`block text-sm ${p.name ? 'text-ink-soft' : 'italic text-amber-800'}`}>{p.name || 'Vacant'}</span>
                    </span>
                    {p.position_en && (
                        <button type="button" disabled={busy} onClick={() => add(p.position_en, !!p.is_staff)}
                            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand ring-1 ring-brand/30 hover:bg-brand/5 disabled:opacity-50">
                            Add another
                        </button>
                    )}
                </li>
            ))}
        </>
    );

    return (
        <section className="rounded-xl bg-paper p-4 ring-1 ring-line">
            <h3 className="flex items-center gap-2 font-bold"><Icon name="users" className="size-5 text-brand" />Posts in this unit</h3>
            <p className="mt-0.5 text-sm text-ink-soft">Saved right away. Fill in names and photos under Officials. Staff show in a smaller list under the head.</p>

            {posts === null ? <p className="mt-3 text-ink-soft">Loading…</p> : (
                <ul className="mt-3 divide-y divide-line overflow-hidden rounded-lg bg-white ring-1 ring-line">
                    {posts.length === 0 && <li className="px-3 py-2.5 text-ink-soft">No posts yet.</li>}
                    {group('Head', posts.filter((p) => !p.is_staff))}
                    {group('Staff', posts.filter((p) => p.is_staff))}
                </ul>
            )}

            <label htmlFor={`new-post-${unitId}`} className="mt-4 mb-1 block text-sm font-medium">New post</label>
            <div className="flex flex-wrap gap-2">
                <input id={`new-post-${unitId}`} value={title} onChange={(e) => setTitle(e.target.value)} list={`posts-${unitId}`} maxLength={255}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(title, true); } }}
                    placeholder="e.g. Computer Programmer II"
                    className="min-w-0 flex-[1_1_16rem] rounded-lg border border-line bg-white px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20" />
                <datalist id={`posts-${unitId}`}>{kinds.map((k) => <option key={k} value={k} />)}</datalist>
                <button type="button" disabled={!title.trim() || busy} onClick={() => add(title, true)}
                    className="min-h-10 shrink-0 rounded-lg bg-brand px-4 font-bold text-white disabled:opacity-40">Add staff</button>
                <button type="button" disabled={!title.trim() || busy} onClick={() => add(title, false)}
                    className="min-h-10 shrink-0 rounded-lg px-4 font-medium text-brand ring-1 ring-brand/30 hover:bg-brand/5 disabled:opacity-40">Add head</button>
            </div>
            {state && !busy && <p className="mt-1.5 text-sm text-danger">{state}</p>}
        </section>
    );
}
