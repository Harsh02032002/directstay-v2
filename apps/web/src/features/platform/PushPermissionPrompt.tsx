import { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { getPushConfig, pushSupported, registerBrowserPush } from './pushClient';

const SNOOZE_KEY = 'ds_push_prompt_snooze';

/**
 * Asks once (politely) to turn on browser notifications. When permission is already granted it just
 * re-registers this browser for the signed-in user, so alerts follow whoever is logged in.
 */
export function PushPermissionPrompt({ userKey }: { userKey: string }) {
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!userKey || !pushSupported()) return;
    getPushConfig().then((cfg) => {
      if (cancelled || !cfg) return;
      if (Notification.permission === 'granted') {
        registerBrowserPush().catch(() => {});
        return;
      }
      if (Notification.permission !== 'default') return;
      let snoozedUntil = 0;
      try {
        snoozedUntil = Number(localStorage.getItem(SNOOZE_KEY) || 0);
      } catch {
        /* ignore */
      }
      if (Date.now() > snoozedUntil) setShow(true);
    });
    return () => {
      cancelled = true;
    };
  }, [userKey]);

  if (!show) return null;

  const later = () => {
    try {
      localStorage.setItem(SNOOZE_KEY, String(Date.now() + 3 * 24 * 3600 * 1000));
    } catch {
      /* ignore */
    }
    setShow(false);
  };

  const enable = async () => {
    setBusy(true);
    setMsg('');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      setBusy(false);
      later();
      return;
    }
    const r = await registerBrowserPush();
    setBusy(false);
    if (r.ok) setShow(false);
    else setMsg(r.error || 'Could not turn on notifications.');
  };

  return (
    <div className="fixed bottom-4 left-4 z-[60] w-[min(340px,calc(100vw-32px))] rounded-2xl border border-[color:var(--ds-accent-light,#E5C687)] bg-white p-4 shadow-xl" role="dialog" aria-label="Turn on notifications">
      <button onClick={later} className="absolute right-2 top-2 rounded-full p-1 text-stone-400 hover:bg-stone-100" aria-label="Later">
        <X size={14} />
      </button>
      <div className="flex gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--ds-accent,#C49A3A)]/15 text-[color:var(--ds-accent-dark,#8B691E)]">
          <BellRing size={18} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-stone-900">Get instant alerts</p>
          <p className="mt-0.5 text-xs text-stone-600">New bookings, check-ins, check-outs, payments and support replies — even when this tab is closed.</p>
          {msg && <p className="mt-1 text-xs text-red-600">{msg}</p>}
          <div className="mt-3 flex gap-2">
            <button onClick={enable} disabled={busy} className="rounded-lg bg-[color:var(--ds-primary,#17120F)] px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60">
              {busy ? 'Turning on…' : 'Turn on'}
            </button>
            <button onClick={later} className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100">
              Later
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
