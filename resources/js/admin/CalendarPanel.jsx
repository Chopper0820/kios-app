import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import Icon from '../components/Icon';

const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

/**
 * Admin → Events: connect a Google Calendar by its iCal address. Its events are
 * copied to the kiosk every 15 minutes (and on "Sync now"), shown in the kiosk's
 * own design. Copied events are edited in Google Calendar, not here.
 */
export default function CalendarPanel({ onSynced }) {
    const [status, setStatus] = useState(null);
    const [url, setUrl] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [help, setHelp] = useState(false);

    useEffect(() => {
        api('/admin/calendar').then((s) => { setStatus(s); setUrl(s.calendar_ics_url || ''); }).catch((e) => setError(e.message));
    }, []);

    const call = async (fn) => {
        setBusy(true); setError('');
        try {
            const s = await fn();
            setStatus(s); setUrl(s.calendar_ics_url || '');
            onSynced();
        } catch (e) {
            setError(e.message);
            api('/admin/calendar').then(setStatus).catch(() => {});
            onSynced();
        } finally {
            setBusy(false);
        }
    };
    const save = (e) => { e.preventDefault(); call(() => api('/admin/calendar', { method: 'PUT', body: { calendar_ics_url: url.trim() || null } })); };
    const syncNow = () => call(() => api('/admin/calendar/sync', { method: 'POST' }));
    const disconnect = () => { if (confirm('Stop syncing? Events copied from Google Calendar will be removed from the kiosk. Events added here stay.')) call(() => api('/admin/calendar', { method: 'PUT', body: { calendar_ics_url: null } })); };

    const connected = !!status?.calendar_ics_url;
    const input = 'min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20';

    return (
        <section className="mt-5 rounded-xl bg-white p-5 ring-1 ring-line">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h2 className="flex items-center gap-2 text-lg font-bold"><Icon name="calendar" className="size-5 text-brand" />Google Calendar</h2>
                    <p className="mt-1 text-ink-soft">Events from your Google Calendar appear on the kiosk automatically, updated every 15 minutes. Change them in Google Calendar.</p>
                </div>
                {connected && (
                    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${status.error ? 'bg-red-50 text-danger' : 'bg-green-50 text-ok'}`}>
                        <span className={`size-2 rounded-full ${status.error ? 'bg-danger' : 'bg-ok'}`} />{status.error ? 'Sync problem' : 'Connected'}
                    </span>
                )}
            </div>

            <form onSubmit={save} className="mt-4">
                <label htmlFor="ics" className="mb-1 block text-sm font-medium">Calendar address (iCal format) or Google embed code</label>
                <div className="flex flex-wrap gap-2">
                    <input id="ics" className={input} value={url} onChange={(e) => setUrl(e.target.value)} maxLength={2000}
                        placeholder="https://calendar.google.com/calendar/ical/…/basic.ics" />
                    <button type="submit" disabled={busy || url.trim() === (status?.calendar_ics_url || '')}
                        className="min-h-10 rounded-lg bg-brand px-4 font-bold text-white disabled:opacity-40">{busy ? 'Syncing…' : connected ? 'Save and sync' : 'Connect'}</button>
                    {connected && <button type="button" disabled={busy} onClick={syncNow} className="min-h-10 rounded-lg px-4 font-medium text-brand ring-1 ring-brand/30 hover:bg-brand/5 disabled:opacity-40">Sync now</button>}
                    {connected && <button type="button" disabled={busy} onClick={disconnect} className="min-h-10 rounded-lg px-3 font-medium text-danger hover:bg-red-50 disabled:opacity-40">Disconnect</button>}
                </div>
            </form>

            {connected && status.synced_at && !status.error && (
                <p className="mt-2 text-sm text-ink-soft">Last synced {when(status.synced_at)}: {status.event_count} {status.event_count === 1 ? 'event' : 'events'} in the next 12 months.</p>
            )}
            {(error || status?.error) && <p role="alert" className="mt-2 text-sm text-danger">{error || status.error}</p>}

            <button type="button" onClick={() => setHelp((h) => !h)} aria-expanded={help} className="mt-3 text-sm font-medium text-brand hover:underline">
                {help ? 'Hide' : 'Where do I find the address?'}
            </button>
            {help && (
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-ink-soft">
                    <li>Open Google Calendar on a computer. Under <b>My calendars</b>, point at the calendar and choose <b>⋮ → Settings and sharing</b>.</li>
                    <li>Under <b>Integrate calendar</b>, copy <b>Public address in iCal format</b> (the calendar must be public), or <b>Secret address in iCal format</b> to keep it private.</li>
                    <li>Paste it above and press <b>Connect</b>. Google's <b>embed code</b> (the                     <li>Paste it above and press <b>Connect</b>.</li>lt;iframe                    <li>Paste it above and press <b>Connect</b>.</li>gt; text) also works if the calendar is public.</li>
                </ol>
            )}
        </section>
    );
}
