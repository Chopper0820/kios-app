import React, { useEffect, useRef, useState } from 'react';
import Icon from '../components/Icon';
import { tr } from '../lib/i18n';

const isActive = (v, now) =>
    (!v.starts_at || new Date(v.starts_at).getTime() <= now) && (!v.ends_at || new Date(v.ends_at).getTime() >= now);

/** Videos playing right now; re-checked every 30 s so scheduled ones start/stop on time. */
export function useActiveVideos(videos = []) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const id = setInterval(() => setNow(Date.now()), 30_000);
        return () => clearInterval(id);
    }, []);
    return videos.filter((v) => isActive(v, now));
}

const LABELS = {
    en: { sound: 'Turn sound on', mute: 'Turn sound off', next: 'Next video', fullscreen: 'Full screen' },
    fil: { sound: 'Buksan ang tunog', mute: 'Patayin ang tunog', next: 'Susunod na video', fullscreen: 'Buong screen' },
};

/**
 * Looping playlist for the home screen. Starts muted (browsers only autoplay muted
 * video); visitors can turn sound on. Remounting (e.g. idle return) resets to muted.
 */
export default function VideoPlayer({ videos, lang, className = '', display = false }) {
    const [index, setIndex] = useState(0);
    // The second screen tries to play with sound (allowed when Chrome is started with
    // --autoplay-policy=no-user-gesture-required); the touchscreen always starts muted.
    const [muted, setMuted] = useState(!display);
    const [soundBlocked, setSoundBlocked] = useState(false);
    const [progress, setProgress] = useState(0);
    const videoRef = useRef(null);
    const boxRef = useRef(null);
    const L = LABELS[lang] || LABELS.en;

    const safeIndex = index % videos.length;
    const current = videos[safeIndex];
    const next = () => { setProgress(0); setIndex((i) => (i + 1) % videos.length); };

    // Keep playing after list changes (content refresh) and if the browser paused us.
    useEffect(() => {
        const v = videoRef.current;
        if (!v) return;
        v.muted = muted;
        v.play().catch(() => {
            // Browser refused sound without a tap: fall back to muted so the video still plays.
            if (!muted) { setMuted(true); setSoundBlocked(true); }
        });
    }, [safeIndex, muted, current?.video_url]);

    // Ambient fill: copy a tiny frame twice a second into a canvas that's blurred and
    // stretched behind the video, so a box wider than 16:9 has soft color on the sides
    // instead of black bars. A 32×18 draw is cheap even on modest kiosk PCs.
    const ambientRef = useRef(null);
    useEffect(() => {
        const c = ambientRef.current;
        const ctx = c?.getContext('2d');
        if (!ctx) return;
        const id = setInterval(() => {
            const v = videoRef.current;
            if (v && v.readyState >= 2 && !document.hidden) {
                try { ctx.drawImage(v, 0, 0, c.width, c.height); } catch { /* frame not ready */ }
            }
        }, 500);
        return () => clearInterval(id);
    }, []);

    // Second screen: any click or key on it turns the sound on (one-time setup by staff).
    useEffect(() => {
        if (!display || !soundBlocked) return;
        const on = () => { setSoundBlocked(false); setMuted(false); };
        window.addEventListener('pointerdown', on, { once: true });
        window.addEventListener('keydown', on, { once: true });
        return () => { window.removeEventListener('pointerdown', on); window.removeEventListener('keydown', on); };
    }, [display, soundBlocked]);

    const fullscreen = () => {
        const el = boxRef.current;
        if (document.fullscreenElement) document.exitFullscreen();
        else el?.requestFullscreen?.().catch(() => {});
    };

    if (!current) return null;
    const office = current.office;

    if (display) {
        return (
            <div className={`relative isolate overflow-hidden bg-black ${className}`}>
                <canvas ref={ambientRef} width="32" height="18" aria-hidden="true"
                    className="absolute inset-0 -z-10 size-full scale-125 opacity-60 blur-3xl saturate-150" />
                <video
                    key={current.id}
                    ref={videoRef}
                    src={current.video_url}
                    poster={current.image_url || undefined}
                    autoPlay
                    muted={muted}
                    playsInline
                    preload="auto"
                    loop={videos.length === 1}
                    onEnded={next}
                    onError={() => setTimeout(next, 1500)}
                    onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
                    className="absolute inset-0 size-full object-contain"
                />
                {videos.length > 1 && (
                    <div className="absolute inset-x-10 top-8 flex gap-2" aria-hidden="true">
                        {videos.map((v, i) => (
                            <span key={v.id} className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
                                <span className="block h-full rounded-full bg-white"
                                    style={{ width: i < safeIndex ? '100%' : i === safeIndex ? `${progress * 100}%` : '0%' }} />
                            </span>
                        ))}
                    </div>
                )}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-12 pb-10 pt-32 text-white">
                    {office && (
                        <span className="inline-block rounded-lg bg-accent px-3.5 py-1 text-2xl font-bold text-ink">
                            {office.acronym || tr(office, 'name', lang)}
                        </span>
                    )}
                    <p className="mt-3 max-w-[70%] text-5xl font-bold leading-tight">{tr(current, 'title', lang)}</p>
                    {tr(current, 'caption', lang) && <p className="mt-2 max-w-[70%] text-2xl text-white/80">{tr(current, 'caption', lang)}</p>}
                </div>
                {soundBlocked && (
                    <p role="status" className="absolute right-8 top-14 flex items-center gap-2 rounded-full bg-black/60 px-4 py-2 text-base text-white/85">
                        <Icon name="mute" className="size-5" />Sound is off. Click anywhere on this screen to turn it on.
                    </p>
                )}
            </div>
        );
    }

    return (
        <div ref={boxRef} className={`group relative isolate overflow-hidden rounded-2xl bg-ink shadow-[0_1px_2px_rgba(22,33,58,0.06)] ring-1 ring-line ${className}`}>
            <canvas ref={ambientRef} width="32" height="18" aria-hidden="true"
                className="absolute inset-0 -z-10 size-full scale-125 opacity-70 blur-3xl saturate-150" />
            <div aria-hidden="true" className="absolute inset-0 -z-10 bg-ink/35" />
            <video
                key={current.id}
                ref={videoRef}
                src={current.video_url}
                poster={current.image_url || undefined}
                autoPlay
                muted={muted}
                playsInline
                preload="auto"
                loop={videos.length === 1}
                onEnded={next}
                onError={() => setTimeout(next, 1500)}
                onTimeUpdate={(e) => setProgress(e.currentTarget.duration ? e.currentTarget.currentTime / e.currentTarget.duration : 0)}
                className="absolute inset-0 size-full object-contain"
            />

            {/* Playlist progress: one segment per video */}
            {videos.length > 1 && (
                <div className="absolute inset-x-5 top-4 flex gap-1.5" aria-hidden="true">
                    {videos.map((v, i) => (
                        <span key={v.id} className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
                            <span className="block h-full rounded-full bg-white"
                                style={{ width: i < safeIndex ? '100%' : i === safeIndex ? `${progress * 100}%` : '0%' }} />
                        </span>
                    ))}
                </div>
            )}

            {/* Caption: bottom-left, clear of the controls (which sit top-right) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-6 pb-5 pt-20 text-white">
                {office && (
                    <span className="inline-block rounded-md bg-accent px-2.5 py-0.5 text-[0.95rem] font-bold text-ink">
                        {office.acronym || tr(office, 'name', lang)}
                    </span>
                )}
                <p className="mt-2 line-clamp-2 max-w-[75%] text-[1.6rem] font-bold leading-tight">{tr(current, 'title', lang)}</p>
                {tr(current, 'caption', lang) && <p className="mt-1 line-clamp-1 max-w-[75%] text-lg text-white/80">{tr(current, 'caption', lang)}</p>}
            </div>

            {/* Controls: small glass buttons; the sound one carries a label while muted so visitors know they can */}
            <div className={`absolute right-4 flex gap-2 ${videos.length > 1 ? 'top-9' : 'top-4'}`}>
                <button type="button" onClick={() => setMuted((m) => !m)} aria-label={muted ? L.sound : L.mute}
                    className={`flex h-12 items-center gap-2 rounded-full text-base font-bold ring-1 backdrop-blur-md transition-colors ${muted ? 'bg-white/90 pl-4 pr-5 text-ink ring-white' : 'w-12 justify-center bg-black/30 text-white ring-white/30'}`}>
                    <Icon name={muted ? 'mute' : 'volume'} className="size-5" />
                    {muted && L.sound}
                </button>
                {videos.length > 1 && (
                    <button type="button" onClick={next} aria-label={L.next}
                        className="grid size-12 place-items-center rounded-full bg-black/30 text-white ring-1 ring-white/30 backdrop-blur-md">
                        <Icon name="chevron" className="size-6" />
                    </button>
                )}
                <button type="button" onClick={fullscreen} aria-label={L.fullscreen}
                    className="grid size-12 place-items-center rounded-full bg-black/30 text-white ring-1 ring-white/30 backdrop-blur-md">
                    <Icon name="expand" className="size-5" />
                </button>
            </div>
        </div>
    );
}
