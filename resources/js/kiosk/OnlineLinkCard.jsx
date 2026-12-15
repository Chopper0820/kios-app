import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import Icon from '../components/Icon';
import { tr } from '../lib/i18n';

/** "https://www.example.gov.ph/cav/" -> "example.gov.ph/cav" — easier to read and type. */
const shortUrl = (url) => url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');

/**
 * Online-service link as a QR code. Visitors continue on their own phone, so personal
 * details never get typed into the shared kiosk and the kiosk never leaves this app.
 */
export default function OnlineLinkCard({ service, lang, t }) {
    const url = service.online_url;
    const [qr, setQr] = useState(null);

    useEffect(() => {
        if (!url) return;
        let cancelled = false;
        QRCode.toDataURL(url, { errorCorrectionLevel: 'M', margin: 1, width: 440, color: { dark: '#16213a', light: '#ffffff' } })
            .then((data) => { if (!cancelled) setQr(data); })
            .catch(() => setQr(null));
        return () => { cancelled = true; };
    }, [url]);

    if (!url) return null;
    const title = tr(service, 'online_label', lang) || t.onlineTitle;

    // On a phone the visitor is already holding the device: a link beats a QR code.
    if (window.innerWidth < 640) {
        return (
            <section className="rounded-2xl bg-brand/[0.05] p-5 ring-1 ring-brand/20">
                <p className="flex items-center gap-2 text-base font-bold text-brand">
                    <Icon name="globe" className="size-5" />{t.onlineTitle}
                </p>
                {title !== t.onlineTitle && <h3 className="mt-1 text-xl font-bold leading-tight">{title}</h3>}
                <a href={url} target="_blank" rel="noopener noreferrer"
                    className="mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-lg font-bold text-white shadow-[0_6px_16px_-8px_var(--color-brand)] active:opacity-90">
                    {t.onlineOpen}<Icon name="chevron" className="size-5" />
                </a>
                <p className="mt-3 break-all text-center text-base text-ink-soft">{shortUrl(url)}</p>
            </section>
        );
    }

    return (
        <section className="overflow-hidden rounded-2xl bg-brand/[0.05] ring-1 ring-brand/20">
            <div className="flex flex-col items-center gap-7 p-6 sm:flex-row sm:items-center">
                <div className="shrink-0 rounded-2xl bg-white p-3 shadow-[0_8px_24px_-14px_rgba(22,33,58,0.45)] ring-1 ring-line">
                    {qr
                        ? <img src={qr} alt={`QR code: ${shortUrl(url)}`} className="size-44" />
                        : <div className="size-44 animate-pulse rounded-lg bg-paper" />}
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-left">
                    <p className="flex items-center justify-center gap-2 text-base font-bold text-brand sm:justify-start">
                        <Icon name="globe" className="size-5" />{t.onlineTitle}
                    </p>
                    {title !== t.onlineTitle && <h3 className="mt-1 text-2xl font-bold leading-tight">{title}</h3>}
                    <p className="mt-3 flex items-start justify-center gap-2.5 text-lg leading-snug text-ink sm:justify-start">
                        <Icon name="camera" className="mt-0.5 size-5 shrink-0 text-ink-soft" />{t.onlineScan}
                    </p>
                    <p className="mt-4 text-base text-ink-soft">{t.onlineOr}</p>
                    <p className="mt-1 break-all rounded-xl bg-white px-4 py-2.5 text-xl font-bold tracking-tight ring-1 ring-line">{shortUrl(url)}</p>
                </div>
            </div>
        </section>
    );
}
