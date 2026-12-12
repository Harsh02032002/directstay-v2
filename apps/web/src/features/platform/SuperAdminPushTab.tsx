import { useCallback, useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Megaphone, RefreshCw, Send, Smartphone, XCircle } from 'lucide-react';
import { authHeaders } from '../settings/profile/propertyAccount';
import { getPushConfig, pushSupported, registerBrowserPush } from './pushClient';

interface PushStatusResponse {
  status: { serverReady: boolean; webReady: boolean; sendingAllowed: boolean; projectId: string; webError?: string };
  devices: number;
  byPlatform: Record<string, number>;
  hotelsWithDevices: number;
  stats: { sent: number; failed: number; removed: number; lastError: string; lastSentAt: string };
}

// What gets pushed, for whom. Every bell notification is pushed to the same people automatically.
const CATALOGUE: { group: string; who: string; items: string[] }[] = [
  {
    group: 'Bookings',
    who: 'Hotel admin, owner and staff',
    items: ['New reservation', 'New website (Booking Engine) booking — needs approval', 'New OTA booking (Booking.com, MMT…)', 'Booking modified', 'Booking cancelled'],
  },
  {
    group: 'Front desk',
    who: 'Hotel admin, owner and staff',
    items: ['Guest checked in', 'Guest checked out with bill amount', 'Room marked dirty after checkout (housekeeping)'],
  },
  {
    group: 'Money',
    who: 'Hotel admin, owner and staff',
    items: ['Payment received (amount, mode, guest, room)', 'Refund issued', 'Invoice generated', 'Invoice payment settled', 'Expense logged / approved / rejected', 'Owner ledger entry'],
  },
  {
    group: 'Team',
    who: 'Hotel admin and owner',
    items: ['Staff member added', 'Staff account updated'],
  },
  {
    group: 'Support',
    who: 'Hotel ↔ DirectStay',
    items: ['DirectStay support replied (to hotel)', 'New live chat request (to SuperAdmin)', 'New chat message from a hotel (to SuperAdmin)'],
  },
  {
    group: 'Platform',
    who: 'SuperAdmin and hotel',
    items: ['New hotel registration', 'New property request', 'Hotel approved / suspended', 'Subscription payment submitted / approved / rejected', 'Subscription renewed', 'Announcement from DirectStay (sent from this page)'],
  },
];

async function api(path: string, init?: RequestInit) {
  const res = await fetch(path, { ...init, headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(init?.headers || {}) } });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.success === false) throw new Error(json?.error || `Request failed (${res.status})`);
  return json;
}

const Pill = ({ ok, label }: { ok: boolean; label: string }) => (
  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${ok ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
    {ok ? <CheckCircle2 size={13} /> : <XCircle size={13} />} {label}
  </span>
);

export function SuperAdminPushTab() {
  const [data, setData] = useState<PushStatusResponse | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [form, setForm] = useState({ title: '', message: '', hotelId: '', linkPath: '/admin' });
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    api('/api/superadmin/push/status')
      .then((j) => {
        setData(j);
        setError('');
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  const enableHere = async () => {
    setNote('');
    if (!pushSupported()) return setNote('This browser does not support notifications.');
    if (!(await getPushConfig())) return setNote('Add the Firebase web keys on the server first (see setup below).');
    if ((await Notification.requestPermission()) !== 'granted') return setNote('Notifications are blocked in this browser.');
    const r = await registerBrowserPush();
    setNote(r.ok ? 'This browser will now receive SuperAdmin alerts.' : r.error || 'Could not register this browser.');
    load();
  };

  const test = async () => {
    setNote('');
    try {
      const j = await api('/api/superadmin/push/test', { method: 'POST', body: '{}' });
      setNote(`Test sent to ${j.sent} device(s).`);
    } catch (e: any) {
      setNote(e.message);
    }
    load();
  };

  const broadcast = async () => {
    setSending(true);
    setNote('');
    try {
      const j = await api('/api/superadmin/push/broadcast', { method: 'POST', body: JSON.stringify({ ...form, hotelId: form.hotelId.trim() || 'all' }) });
      setNote(`Announcement sent to ${j.hotels} hotel(s)${j.pushReady ? '' : ' (bell only — push keys not added yet)'}.`);
      setForm((f) => ({ ...f, title: '', message: '' }));
    } catch (e: any) {
      setNote(e.message);
    }
    setSending(false);
    load();
  };

  const s = data?.status;
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-stone-900">Push Notifications</h2>
          <p className="text-sm text-stone-600">Phone (app) and browser alerts for every notification in the bell, for SuperAdmin, hotel admins, owners and staff.</p>
        </div>
        <button onClick={load} className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
          <RefreshCw size={14} /> Refresh
        </button>
      </div>

      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      {note && <p className="rounded-lg bg-[color:var(--ds-accent,#C49A3A)]/10 px-3 py-2 text-sm text-stone-800">{note}</p>}

      <div className="grid gap-4 md:grid-cols-4">
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Setup</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Pill ok={!!s?.serverReady} label="Server key" />
            <Pill ok={!!s?.webReady} label="Web keys" />
            <Pill ok={!!s?.sendingAllowed} label="Live mode" />
          </div>
          {s?.projectId && <p className="mt-2 text-xs text-stone-500">Firebase project: {s.projectId}</p>}
          {s?.webError && <p className="mt-2 text-xs font-medium text-red-700">{s.webError}</p>}
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Registered devices</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">{data?.devices ?? '–'}</p>
          <p className="text-xs text-stone-500">
            Android {data?.byPlatform?.android ?? 0} · iPhone {data?.byPlatform?.ios ?? 0} · Browser {data?.byPlatform?.web ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Hotels with devices</p>
          <p className="mt-1 text-2xl font-bold text-stone-900">{data?.hotelsWithDevices ?? '–'}</p>
        </div>
        <div className="rounded-2xl border border-stone-200 bg-white p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">Since last restart</p>
          <p className="mt-1 text-sm text-stone-800">
            Sent <b>{data?.stats?.sent ?? 0}</b> · Failed <b>{data?.stats?.failed ?? 0}</b> · Old devices removed <b>{data?.stats?.removed ?? 0}</b>
          </p>
          {data?.stats?.lastError && <p className="mt-1 truncate text-xs text-red-600" title={data.stats.lastError}>Last error: {data.stats.lastError}</p>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Megaphone size={18} className="text-[color:var(--ds-accent-dark,#8B691E)]" />
            <h3 className="font-semibold text-stone-900">Send an announcement</h3>
          </div>
          <p className="mt-1 text-xs text-stone-500">Goes to the bell and as a push to every user of the chosen hotels.</p>
          <div className="mt-4 space-y-3">
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={120} placeholder="Title, e.g. New feature: Settle Now in In House" className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm" />
            <textarea value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} maxLength={400} rows={3} placeholder="Message" className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm" />
            <div className="grid gap-3 sm:grid-cols-2">
              <input value={form.hotelId} onChange={(e) => setForm({ ...form, hotelId: e.target.value })} placeholder="Hotel ID (empty = all hotels)" className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm" />
              <input value={form.linkPath} onChange={(e) => setForm({ ...form, linkPath: e.target.value })} placeholder="Open page, e.g. /admin" className="w-full rounded-lg border border-stone-200 px-3 py-2 text-sm" />
            </div>
            <button onClick={broadcast} disabled={sending || !form.title.trim() || !form.message.trim()} className="inline-flex items-center gap-2 rounded-lg bg-[color:var(--ds-primary,#17120F)] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
              <Send size={15} /> {sending ? 'Sending…' : 'Send announcement'}
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <Smartphone size={18} className="text-[color:var(--ds-accent-dark,#8B691E)]" />
            <h3 className="font-semibold text-stone-900">This browser</h3>
          </div>
          <p className="mt-1 text-xs text-stone-500">Get SuperAdmin alerts (registrations, property requests, payments, live chats) here.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button onClick={enableHere} className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-50">
              <BellRing size={15} /> Turn on in this browser
            </button>
            <button onClick={test} className="inline-flex items-center gap-2 rounded-lg border border-stone-200 px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-50">
              <Send size={15} /> Send me a test
            </button>
          </div>
          <div className="mt-5 rounded-xl bg-stone-50 p-4 text-xs leading-relaxed text-stone-700">
            <p className="font-semibold text-stone-900">Setup (one time, on the server .env)</p>
            <p className="mt-1">Firebase console → Project settings:</p>
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>
                Service accounts → Generate new private key → put the JSON in <code>FIREBASE_SERVICE_ACCOUNT_JSON</code> (or the file path in <code>FIREBASE_SERVICE_ACCOUNT_PATH</code>).
              </li>
              <li>
                General → Web app config → <code>FIREBASE_WEB_API_KEY</code>, <code>FIREBASE_PROJECT_ID</code>, <code>FIREBASE_MESSAGING_SENDER_ID</code>, <code>FIREBASE_WEB_APP_ID</code>.
              </li>
              <li>
                Cloud Messaging → Web Push certificates → key pair → <code>FIREBASE_WEB_VAPID_KEY</code>.
              </li>
              <li>Android app: google-services.json goes into the app build (GitHub secret).</li>
            </ul>
            <p className="mt-1">Then reload the app with pm2.</p>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-5">
        <h3 className="font-semibold text-stone-900">What is pushed</h3>
        <p className="mt-1 text-xs text-stone-500">Every notification that appears in the bell is also pushed to the same people. Staff see only their own hotel's alerts.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {CATALOGUE.map((g) => (
            <div key={g.group} className="rounded-xl border border-stone-100 p-3">
              <p className="text-sm font-semibold text-stone-900">{g.group}</p>
              <p className="text-[11px] text-stone-500">{g.who}</p>
              <ul className="mt-2 space-y-1 text-xs text-stone-700">
                {g.items.map((i) => (
                  <li key={i} className="flex gap-1.5">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[color:var(--ds-accent,#C49A3A)]" />
                    {i}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
