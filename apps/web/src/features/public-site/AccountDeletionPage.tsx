import React, { useEffect, useState } from 'react';
import { CheckCircle2, ShieldAlert, Trash2 } from 'lucide-react';

/**
 * Public "Delete your DirectStay account" page (https://directstay.online/delete-account/).
 * Google Play and the App Store require a web link where users can ask for their account and data
 * to be deleted. The request goes to SuperAdmin (bell + push), who verifies and deletes it.
 */
export default function AccountDeletionPage() {
  const [form, setForm] = useState({ scope: 'hotel', hotelName: '', username: '', phone: '', email: '', reason: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [doneId, setDoneId] = useState('');

  useEffect(() => {
    document.title = 'Delete your account | DirectStay PMS';
  }, []);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.hotelName.trim() || !form.username.trim()) return setError('Please enter your hotel name and login username.');
    if (form.phone.replace(/\D/g, '').length < 10 && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) {
      return setError('Please enter your registered mobile number or e-mail so we can verify the request.');
    }
    setBusy(true);
    try {
      const res = await fetch('/api/public/account-deletion-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j?.success) throw new Error(j?.error || 'Could not send the request.');
      setDoneId(j.requestId || 'received');
    } catch (err: any) {
      setError(err?.message || 'Could not send the request. Please e-mail contact@directstay.online.');
    } finally {
      setBusy(false);
    }
  };

  const input = 'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-600/20';
  const label = 'block text-xs font-semibold text-stone-600 mb-1';

  return (
    <div className="min-h-screen bg-[#F7F3EC] text-stone-900 font-sans">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4">
          <a href="/" className="flex items-center gap-2 font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#1E1E1E] text-sm text-[#E5C687]">D</span>
            DirectStay
          </a>
          <a href="/privacy-policy/" className="text-sm text-amber-800 underline">Privacy Policy</a>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-800">DirectStay PMS · Web &amp; mobile app</p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-bold">Delete your account and data</h1>
          <p className="mt-2 text-sm text-stone-600">
            Use this page to ask for your DirectStay hotel account, or your own staff login, to be deleted. You can also do this in the
            app from <b>More → Profile → Delete account</b>, or by e-mailing <a className="underline" href="mailto:contact@directstay.online">contact@directstay.online</a>.
          </p>
        </div>

        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold"><Trash2 className="h-4 w-4 text-red-600" /> What we delete</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
              <li>Hotel login, owner, admin and staff accounts</li>
              <li>Guest profiles and ID proof photos</li>
              <li>Rooms, rates, reservations and settings</li>
              <li>Phone notification tokens and saved app login</li>
            </ul>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <h2 className="flex items-center gap-2 text-sm font-bold"><ShieldAlert className="h-4 w-4 text-amber-700" /> What we must keep</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-700">
              <li>GST tax invoices and payment records, for the period Indian tax law requires (up to 8 years)</li>
              <li>Backups roll off within 90 days</li>
            </ul>
            <p className="mt-2 text-xs text-stone-500">We verify every request with the registered mobile number or e-mail and finish within 30 days.</p>
          </div>
        </section>

        {doneId ? (
          <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-5">
            <p className="flex items-center gap-2 font-bold text-emerald-800"><CheckCircle2 className="h-5 w-5" /> Request received</p>
            <p className="mt-1 text-sm text-emerald-900">
              Reference: <b>{doneId}</b>. Our team will contact you on your registered mobile number or e-mail to confirm, and then delete the
              account within 30 days.
            </p>
          </div>
        ) : (
          <form onSubmit={submit} className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
            <div>
              <label className={label}>What should be deleted?</label>
              <select className={input} value={form.scope} onChange={set('scope')}>
                <option value="hotel">The whole hotel account (owner / admin)</option>
                <option value="staff">Only my staff login</option>
              </select>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={label}>Hotel name *</label>
                <input className={input} value={form.hotelName} onChange={set('hotelName')} maxLength={120} />
              </div>
              <div>
                <label className={label}>Login username *</label>
                <input className={input} value={form.username} onChange={set('username')} maxLength={80} autoComplete="username" />
              </div>
              <div>
                <label className={label}>Registered mobile number</label>
                <input className={input} value={form.phone} onChange={set('phone')} inputMode="tel" maxLength={20} />
              </div>
              <div>
                <label className={label}>Registered e-mail</label>
                <input className={input} type="email" value={form.email} onChange={set('email')} maxLength={120} />
              </div>
            </div>
            <div>
              <label className={label}>Reason (optional)</label>
              <textarea className={input} rows={3} value={form.reason} onChange={set('reason')} maxLength={600} />
            </div>
            {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-red-600 px-4 py-3 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? 'Sending…' : 'Request account deletion'}
            </button>
            <p className="text-xs text-stone-500">Staff members can also ask their hotel admin to remove their login from HRM → Staff.</p>
          </form>
        )}

        <p className="text-xs text-stone-500">
          DirectStay PMS · contact@directstay.online · +91 79785 63771 ·{' '}
          <a className="underline" href="/terms-and-conditions/">Terms</a>
        </p>
      </main>
    </div>
  );
}
