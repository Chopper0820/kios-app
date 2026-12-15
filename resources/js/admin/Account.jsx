import React, { useState } from 'react';
import { api } from '../lib/api';
import { useAuth } from './AdminApp';

const input = 'w-full rounded-lg border border-line bg-white px-3 py-2 outline-none focus:border-brand';

export default function Account() {
    const { user } = useAuth();
    const [form, setForm] = useState({ current_password: '', password: '', password_confirmation: '' });
    const [errors, setErrors] = useState({});
    const [notice, setNotice] = useState('');

    const submit = async (e) => {
        e.preventDefault();
        setErrors({}); setNotice('');
        try {
            await api('/admin/password', { method: 'PUT', body: form });
            setForm({ current_password: '', password: '', password_confirmation: '' });
            setNotice('Password changed.');
        } catch (ex) {
            setErrors(ex.errors || {});
            if (!ex.errors) setNotice(ex.message);
        }
    };

    const row = (k, label, auto) => (
        <div>
            <label htmlFor={k} className="mb-1.5 block font-medium">{label}</label>
            <input id={k} type="password" autoComplete={auto} required value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className={input} />
            {errors[k] && <p className="mt-1 text-sm text-danger">{errors[k][0]}</p>}
        </div>
    );

    return (
        <div className="mx-auto max-w-lg space-y-6">
            <div>
                <h1 className="text-2xl font-bold">My account</h1>
                <p className="text-ink-soft">{user.name} · {user.email} · {user.role === 'org_admin' ? 'Administrator' : 'Content editor'}</p>
            </div>
            <form onSubmit={submit} className="space-y-4 rounded-xl bg-white p-6 ring-1 ring-line">
                <h2 className="text-lg font-bold">Change password</h2>
                {row('current_password', 'Current password', 'current-password')}
                {row('password', 'New password (at least 10 characters)', 'new-password')}
                {row('password_confirmation', 'Repeat new password', 'new-password')}
                {notice && <p role="status" className="text-ok">{notice}</p>}
                <button type="submit" className="rounded-lg bg-brand px-5 py-2.5 font-bold text-white">Change password</button>
            </form>
        </div>
    );
}
