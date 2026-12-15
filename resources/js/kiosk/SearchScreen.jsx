import React, { useMemo, useState } from 'react';
import Icon from '../components/Icon';
import { tr } from '../lib/i18n';
import { ScreenHeader } from './ModuleScreen';

const ROWS = ['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'];

const normalize = (s) => (s || '').toString().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Fields searched per module (both languages). */
const FIELDS = {
    services: ['title', 'description', 'requirements', 'steps'],
    offices: ['name', 'acronym', 'description', 'location'],
    faqs: ['question', 'answer'],
    announcements: ['title', 'body'],
    events: ['title', 'description', 'venue'],
    pages: ['title', 'content'],
    orgchart: ['name', 'acronym', 'people'],
};

/** Space-separated words with a leading space, so " id" matches the word "ID" but not "holidays". */
function haystack(item, fields) {
    const text = fields.flatMap((f) => [item[f], item[`${f}_en`], item[`${f}_fil`]]).flat().filter(Boolean).join(' ');
    return ' ' + normalize(text).replace(/[^a-z0-9ñ]+/g, ' ');
}

export default function SearchScreen({ data, lang, setLang, t, goHome, openModule }) {
    const [q, setQ] = useState('');
    // Wide screens (the kiosk) get the on-screen keyboard; phones and small tablets use their own.
    const ownKeyboard = window.innerWidth >= 768;

    const results = useMemo(() => {
        const words = normalize(q).split(/\s+/).filter((w) => w.length > 1);
        if (!words.length) return [];
        const out = [];
        for (const m of data.modules) {
            for (const item of data[m.key] || []) {
                const hay = haystack(item, FIELDS[m.key] || FIELDS.pages); // custom sections hold pages
                if (words.every((w) => hay.includes(` ${w}`))) out.push({ module: m, item });
            }
        }
        return out.slice(0, 30);
    }, [q, data]);

    const press = (k) => setQ((s) => (s + k).slice(0, 60));

    return (
        <div className="flex h-dvh flex-col">
            <ScreenHeader org={data.organization} title={t.search} icon="search" lang={lang} setLang={setLang} t={t} onBack={goHome} goHome={goHome} />

            <div className="mx-auto w-full max-w-5xl px-4 pt-4 sm:px-6 sm:pt-6">
                <label className="flex min-h-14 items-center gap-3 rounded-2xl border-2 border-brand bg-white px-4 sm:min-h-20 sm:gap-4 sm:px-6">
                    <Icon name="search" className="size-6 shrink-0 text-brand sm:size-8" />
                    {/* Kiosk: inputMode none, so only the on-screen keyboard below shows.
                        Phones and small tablets use their own keyboard instead. */}
                    <input value={q} onChange={(e) => setQ(e.target.value)} inputMode={ownKeyboard ? 'none' : 'search'} autoFocus
                        enterKeyHint="search" placeholder={t.searchPlaceholder} aria-label={t.search}
                        className="min-w-0 flex-1 bg-transparent text-xl outline-none placeholder:text-ink-soft/60 focus-visible:outline-none sm:text-3xl" />
                    {q && <button type="button" onClick={() => setQ('')} className="min-h-12 shrink-0 rounded-xl px-3 text-base font-bold text-ink-soft sm:px-4 sm:text-lg">{t.clear}</button>}
                </label>
                {q.trim().length > 1 && <p className="mt-3 text-base text-ink-soft sm:text-lg">{t.results(results.length)}</p>}
            </div>

            <div className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-4 py-4 sm:px-6">
                {q.trim().length > 1 && !results.length && <p className="py-10 text-center text-xl text-ink-soft sm:text-2xl">{t.noResults}</p>}
                <ul className="space-y-3">
                    {results.map(({ module, item }) => (
                        <li key={module.key + item.id}>
                            <button type="button" onClick={() => openModule(module.key, item.id)}
                                className="flex min-h-18 w-full items-center gap-3 rounded-2xl bg-white px-4 py-3.5 text-left shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line transition-colors hover:ring-brand/50 active:bg-paper sm:gap-4 sm:px-5 sm:py-4">
                                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand sm:size-12"><Icon name={module.icon} /></span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-lg font-bold leading-snug sm:text-xl">{tr(item, 'title', lang) || tr(item, 'name', lang) || tr(item, 'question', lang)}</span>
                                    <span className="text-base text-ink-soft sm:text-lg">{lang === 'fil' ? module.label_fil || module.label_en : module.label_en}</span>
                                </span>
                                <Icon name="chevron" className="size-6 shrink-0 text-ink-soft" />
                            </button>
                        </li>
                    ))}
                </ul>
            </div>

            {ownKeyboard && <div className="border-t border-line bg-white p-4" aria-label="On-screen keyboard">
                <div className="mx-auto max-w-5xl space-y-2">
                    {ROWS.map((row) => (
                        <div key={row} className="flex justify-center gap-2">
                            {[...row].map((k) => (
                                <Key key={k} onPress={() => press(k.toLowerCase())}>{k}</Key>
                            ))}
                            {row === ROWS[2] && <Key wide onPress={() => setQ((s) => s.slice(0, -1))} label="Backspace">⌫</Key>}
                        </div>
                    ))}
                    <div className="flex justify-center gap-2">
                        <Key extraWide onPress={() => press(' ')}>{t.space}</Key>
                    </div>
                </div>
            </div>}
        </div>
    );
}

function Key({ children, onPress, wide, extraWide, label }) {
    return (
        <button type="button" onClick={onPress} aria-label={label}
            className={`h-16 rounded-xl bg-paper text-2xl font-bold ring-1 ring-line active:bg-brand active:text-white ${extraWide ? 'w-96' : wide ? 'w-28' : 'w-16'}`}>
            {children}
        </button>
    );
}
