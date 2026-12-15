import React, { useState } from 'react';
import { api, token } from '../lib/api';

const inputCls = (error) => `w-full rounded-lg border bg-white px-3 py-2 outline-none focus:border-brand ${error ? 'border-danger' : 'border-line'}`;

/** ISO string -> value for <input type="datetime-local"> in local time. */
function toLocalInput(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function FieldInput({ field, name, value, onChange, options = [], required, error }) {
    const id = name;
    let control;

    switch (field.type) {
        case 'textarea':
            control = <textarea id={id} rows={field.rows || 4} value={value ?? ''} required={required} onChange={(e) => onChange(name, e.target.value)} className={inputCls(error)} />;
            break;
        case 'lines':
            control = (
                <textarea id={id} rows={5} value={(value || []).join('\n')} onChange={(e) => onChange(name, e.target.value.split('\n'))}
                    className={inputCls(error)} placeholder="One item per line" />
            );
            break;
        case 'checkbox':
            control = (
                <label className="inline-flex items-center gap-2.5">
                    <input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange(name, e.target.checked)} className="size-5 accent-[var(--color-brand)]" />
                    <span className="font-medium">{field.label}</span>
                </label>
            );
            break;
        case 'select':
            control = (
                <select id={id} value={value ?? ''} required={required} onChange={(e) => onChange(name, e.target.value)} className={inputCls(error)}>
                    {!required && <option value="">— None —</option>}
                    {options.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                </select>
            );
            break;
        case 'datetime':
            control = <input id={id} type="datetime-local" value={toLocalInput(value)} required={required} onChange={(e) => onChange(name, e.target.value)} className={inputCls(error)} />;
            break;
        case 'number':
            control = <input id={id} type="number" min="0" value={value ?? ''} onChange={(e) => onChange(name, e.target.value)} className={`${inputCls(error)} max-w-40`} />;
            break;
        case 'image':
            control = <ImageInput id={id} value={value} onChange={(v) => onChange(name, v)} />;
            break;
        case 'video':
            control = <VideoInput id={id} value={value} onChange={(v) => onChange(name, v)} />;
            break;
        default:
            control = (
                <input id={id} type={['email', 'password', 'url'].includes(field.type) ? field.type : 'text'}
                    placeholder={field.type === 'url' ? 'https://' : undefined}
                    autoComplete={field.type === 'password' ? 'new-password' : undefined}
                    value={value ?? ''} required={required} onChange={(e) => onChange(name, e.target.value)} className={inputCls(error)} />
            );
    }

    return (
        <>
            {control}
            {field.help && !error && <p className="mt-1 text-sm text-ink-soft">{field.help}</p>}
            {error && <p className="mt-1 text-sm text-danger">{error}</p>}
        </>
    );
}

/** Video upload with a progress bar (XHR, since fetch can't report upload progress). */
export function VideoInput({ id, value, onChange }) {
    const [progress, setProgress] = useState(null);
    const [error, setError] = useState('');

    const upload = (file) => {
        if (!file) return;
        if (!/\.(mp4|webm)$/i.test(file.name)) {
            setError('Upload an MP4 or WebM video. Convert .mov or .avi files to MP4 first.');
            return;
        }
        setError('');
        setProgress(0);
        const fd = new FormData();
        fd.append('file', file);
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/admin/uploads/video');
        xhr.setRequestHeader('Accept', 'application/json');
        xhr.setRequestHeader('Authorization', `Bearer ${token.get()}`);
        xhr.upload.onprogress = (e) => e.lengthComputable && setProgress(Math.round((e.loaded / e.total) * 100));
        xhr.onload = () => {
            setProgress(null);
            let body = null;
            try { body = JSON.parse(xhr.responseText); } catch { /* not JSON */ }
            if (xhr.status === 201) onChange(body.path);
            else if (xhr.status === 413) setError('The video is larger than the server allows. Start the app with serve.cmd, or raise PHP upload_max_filesize and post_max_size.');
            else setError(body?.errors?.file?.[0] || body?.message || `Upload failed (${xhr.status}).`);
        };
        xhr.onerror = () => { setProgress(null); setError('Upload failed. Check the connection and try again.'); };
        xhr.send(fd);
    };

    return (
        <div className="space-y-3">
            {value && (
                <video src={`/storage/${value}`} controls muted className="aspect-video w-full max-w-md rounded-lg bg-ink object-contain" />
            )}
            <input id={id} type="file" accept="video/mp4,video/webm" disabled={progress !== null}
                onChange={(e) => upload(e.target.files?.[0])}
                className="block text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-paper file:px-3 file:py-2 file:font-medium" />
            {progress !== null ? (
                <div>
                    <div className="h-2 w-full max-w-md overflow-hidden rounded-full bg-paper ring-1 ring-line">
                        <div className="h-full bg-brand transition-[width]" style={{ width: `${progress}%` }} />
                    </div>
                    <p className="mt-1 text-sm text-ink-soft">Uploading… {progress}% — keep this window open.</p>
                </div>
            ) : (
                <p className="text-sm text-ink-soft">MP4 (H.264) or WebM, up to 512 MB. Landscape 16:9, 1920×1080 or 1280×720 works best.</p>
            )}
            {error && <p className="text-sm text-danger">{error}</p>}
        </div>
    );
}

/**
 * Phone and camera photos are often 3–8 MB, more than the server accepts and far
 * more than a kiosk needs. Large images are scaled to at most 1600 px and saved as
 * JPEG (PNG stays PNG, to keep logo transparency). Small files go up untouched.
 */
const MAX_SIDE = 1600;
async function shrinkImage(file) {
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size <= 1.5 * 1024 * 1024) return file;
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close?.();
        const png = file.type === 'image/png';
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, png ? 'image/png' : 'image/jpeg', 0.85));
        if (!blob || blob.size >= file.size) return file;
        const name = file.name.replace(/\.[^.]+$/, '') + (png ? '.png' : '.jpg');
        return new File([blob], name, { type: blob.type });
    } catch {
        return file; // the server will say what's wrong
    }
}

export function ImageInput({ id, value, onChange }) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const url = value ? `/storage/${value}` : null;

    const upload = async (picked) => {
        if (!picked) return;
        setBusy(true); setError('');
        const file = await shrinkImage(picked);
        const fd = new FormData();
        fd.append('file', file, file.name);
        try {
            const res = await api('/admin/uploads', { method: 'POST', body: fd });
            onChange(res.path);
        } catch (e) {
            setError(e.errors?.file?.[0] || e.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="flex items-center gap-4">
            {url
                ? <img src={url} alt="" className="size-20 shrink-0 rounded-lg object-cover ring-1 ring-line" />
                : <div className="grid size-20 shrink-0 place-items-center rounded-lg bg-paper text-sm text-ink-soft ring-1 ring-line">No image</div>}
            <div className="min-w-0 flex-1">
                <input id={id} type="file" accept="image/png,image/jpeg,image/webp" disabled={busy}
                    onChange={(e) => upload(e.target.files?.[0])} className="block w-full min-w-0 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-paper file:px-3 file:py-2 file:font-medium" />
                <p className="mt-1 text-sm text-ink-soft">{busy ? 'Uploading…' : 'JPG, PNG or WebP, up to 4 MB.'}</p>
                {value && <button type="button" onClick={() => onChange(null)} className="mt-1 text-sm font-medium text-danger">Remove image</button>}
                {error && <p className="mt-1 text-sm text-danger">{error}</p>}
            </div>
        </div>
    );
}
