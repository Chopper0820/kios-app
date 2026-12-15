import React from 'react';

const LANGS = [['en', 'English', 'EN'], ['fil', 'Filipino', 'FIL']];

/** English / Filipino switch. Phones show the short codes so the bar keeps room for the name. */
export default function LanguageToggle({ lang, setLang, inverted = false }) {
    return (
        <div role="group" aria-label="Language" className={`inline-flex shrink-0 rounded-full p-1 ${inverted ? 'bg-white/15' : 'bg-paper ring-1 ring-line'}`}>
            {LANGS.map(([code, label, short]) => {
                const active = lang === code;
                return (
                    <button key={code} type="button" aria-pressed={active} aria-label={label} onClick={() => setLang(code)}
                        className={`min-h-11 rounded-full px-3.5 text-base font-bold transition-colors sm:min-h-12 sm:px-6 sm:text-lg ${
                            active
                                ? inverted ? 'bg-white text-brand' : 'bg-brand text-white'
                                : inverted ? 'text-white' : 'text-ink-soft'
                        }`}>
                        <span className="sm:hidden">{short}</span>
                        <span className="hidden sm:inline">{label}</span>
                    </button>
                );
            })}
        </div>
    );
}
