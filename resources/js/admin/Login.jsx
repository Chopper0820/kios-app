import React, { useState } from 'react';
import { api, token } from '../lib/api';
import { useAuth } from './AdminApp';

export default function Login() {
    const { setUser } = useAuth();
    const [form, setForm] = useState({ email: '', password: '' });
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            const res = await api('/admin/login', { method: 'POST', body: form, auth: false });
            token.set(res.token);
            setUser(res.user);
        } catch (err) {
            setError(err.status === 429 ? 'Too many attempts. Wait a minute, then try again.' : err.errors?.email?.[0] || err.message);
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="grid min-h-full place-items-center bg-brand p-4">
            <form onSubmit={submit} className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
                <h1 className="text-2xl font-bold">Sign in to the kiosk admin</h1>
                <p className="mt-1 text-ink-soft">Manage what visitors see on your information kiosk.</p>

                <label className="mt-6 block font-medium" htmlFor="email">Email</label>
                <input id="email" type="email" autoComplete="username" required value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 outline-none focus:border-brand" />

                <label className="mt-4 block font-medium" htmlFor="password">Password</label>
                <input id="password" type="password" autoComplete="current-password" required value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-line px-3 py-2.5 outline-none focus:border-brand" />

                {error && <p role="alert" className="mt-4 rounded-lg bg-danger/10 px-3 py-2 text-danger">{error}</p>}

                <button type="submit" disabled={busy}
                    className="mt-6 w-full rounded-lg bg-brand py-3 font-bold text-white disabled:opacity-60">
                    {busy ? 'Signing in…' : 'Sign in'}
                </button>
            </form>
        </div>
    );
}
