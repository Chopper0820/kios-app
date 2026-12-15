/** "DepEd MIMAROPA" -> "DM", "Sample Media Network" -> "SM". */
export const initials = (name = '') =>
    name.split(/\s+/).filter((w) => /^[A-Za-z]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '•';

export function timeAgo(iso) {
    if (!iso) return 'never';
    const s = Math.round((Date.now() - new Date(iso)) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return `${Math.floor(s / 86400)} d ago`;
}

export const fmtNum = (n) => new Intl.NumberFormat('en-PH').format(n ?? 0);

/** Percent change, or null when there is no baseline. */
export const pctChange = (now, before) => (before ? Math.round(((now - before) / before) * 100) : null);
