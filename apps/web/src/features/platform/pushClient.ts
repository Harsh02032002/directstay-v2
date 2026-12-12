// Browser push (Firebase Cloud Messaging). Loads Firebase only when the server has push keys.
import { authHeaders } from '../settings/profile/propertyAccount';

export interface PushConfig {
  enabled: boolean;
  firebase: { apiKey: string; authDomain: string; projectId: string; messagingSenderId: string; appId: string } | null;
  vapidKey: string;
}

const TOKEN_KEY = 'ds_push_token';
let configPromise: Promise<PushConfig | null> | null = null;

export function pushSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window && window.isSecureContext;
}

export function getPushConfig(): Promise<PushConfig | null> {
  if (!configPromise) {
    configPromise = fetch('/api/push/config')
      .then((r) => r.json())
      .then((j) => (j?.enabled && j.firebase ? (j as PushConfig) : null))
      .catch(() => null);
  }
  return configPromise;
}

function savedToken(): string {
  try {
    return localStorage.getItem(TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

/** Gets a push token for this browser and registers it for the signed-in user. Call after permission is granted. */
export async function registerBrowserPush(): Promise<{ ok: boolean; error?: string }> {
  if (!pushSupported()) return { ok: false, error: 'This browser does not support notifications.' };
  const cfg = await getPushConfig();
  if (!cfg?.firebase) return { ok: false, error: 'Push notifications are not set up on the server yet.' };
  if (Notification.permission !== 'granted') return { ok: false, error: 'Notifications are blocked for this site.' };
  try {
    const qs = new URLSearchParams(cfg.firebase as unknown as Record<string, string>).toString();
    const registration = await navigator.serviceWorker.register(`/firebase-messaging-sw.js?${qs}`, { scope: '/firebase-cloud-messaging-push-scope' });
    const [{ initializeApp, getApps }, { getMessaging, getToken }] = await Promise.all([import('firebase/app'), import('firebase/messaging')]);
    const app = getApps()[0] || initializeApp(cfg.firebase);
    const token = await getToken(getMessaging(app), { vapidKey: cfg.vapidKey, serviceWorkerRegistration: registration });
    if (!token) return { ok: false, error: 'Could not get a push token.' };
    const res = await fetch('/api/push/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders() },
      body: JSON.stringify({ token, platform: 'web' }),
    });
    if (!res.ok) return { ok: false, error: 'Could not register this browser.' };
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* ignore */
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: String(err?.message || err) };
  }
}

/** Removes this browser's token (call on logout so the next user does not get the previous user's alerts). */
export async function unregisterBrowserPush(): Promise<void> {
  const token = savedToken();
  if (!token) return;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* ignore */
  }
  await fetch('/api/push/unregister', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) }).catch(() => {});
}
