/**
 * SuperAdmin sessions receive state_changed events for every hotel.
 * - A SuperAdmin "View" tab (/admin/...?hotelId=X&asAdmin=true) must ignore events that only touched other hotels
 *   without advancing its known revision (so stale-revision 409 protection is preserved), while still refetching
 *   when its viewed hotel changes, on global events (hotelIds: null), or when a probe discovers an unseen revision.
 * - A SuperAdmin portal tab (/superadmin/...) must coalesce bursts of events into one refetch after ~5s.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser globals (installed before the module is loaded)
const store = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  };
};
const g = globalThis as any;
g.window = {
  setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms) as unknown as number,
  clearTimeout: (id: any) => clearTimeout(id),
  setInterval: (fn: () => void, ms: number) => setInterval(fn, ms) as unknown as number,
  clearInterval: (id: any) => clearInterval(id),
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
  location: { pathname: '/admin/dashboard', search: '?hotelId=hotel-7&asAdmin=true' },
};
g.document = { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} };
g.sessionStorage = store();
g.localStorage = store();
g.sessionStorage.setItem('pms_session_token', 'tok-super-1');
g.sessionStorage.setItem('pms_role', 'SuperAdmin');
g.sessionStorage.setItem('pms_hotel_id', 'hotel-7');

class FakeEventSource {
  static last: FakeEventSource | null = null;
  listeners = new Map<string, (ev: any) => void>();
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeEventSource.last = this;
  }
  addEventListener(name: string, fn: (ev: any) => void) {
    this.listeners.set(name, fn);
  }
  emit(name: string, data?: unknown) {
    this.listeners.get(name)?.({ data: data === undefined ? undefined : JSON.stringify(data) });
  }
  close() {}
}
g.EventSource = FakeEventSource;

let serverRevision = 5;
const calls: string[] = [];
const fullUrls: string[] = [];
g.fetch = async (url: string) => {
  fullUrls.push(String(url));
  calls.push(String(url).split('?')[0]);
  const body = String(url).startsWith('/api/db/revision')
    ? { success: true, revision: serverRevision }
    : { success: true, data: { _stateRevision: serverRevision, hotels: [] } };
  return { ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body };
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stateCalls = () => calls.filter((c) => c === '/api/db/state').length;

test('SuperAdmin View tab ignores other-hotel events and portal coalesces bursts', async () => {
  const { startLiveStateSync } = await import('../../apps/web/src/data/liveStateSync');
  const { fetchAllFromSupabase } = await import('../../apps/web/src/data/supabaseClient');
  const { getClientKnownStateRevision } = await import('../../apps/web/src/data/billingApi');

  const applied: Array<Record<string, any>> = [];
  const stop = startLiveStateSync({ onRemoteState: (d) => applied.push(d) });
  try {
    const es = FakeEventSource.last!;

    // (a) View tab: first state load at revision 5 (must pass hotelId=hotel-7)
    await fetchAllFromSupabase();
    assert.equal(stateCalls(), 1);
    assert.match(fullUrls[fullUrls.length - 1], /[?&]hotelId=hotel-7(?:&|$)/, 'View tab must request hotelId=hotel-7');
    assert.equal(getClientKnownStateRevision(), 5);

    // Event touching only another hotel (hotel-2) -> no refetch, known revision stays 5
    serverRevision = 6;
    es.emit('state_changed', { revision: 6, hotelIds: ['hotel-2'] });
    await wait(900);
    assert.equal(stateCalls(), 1, 'other-hotel event must not refetch');
    assert.equal(getClientKnownStateRevision(), 5, 'known revision must stay 5 for 409 safety');

    // Reconnect probe returns 6 -> still no refetch (nothing new for hotel-7)
    es.emit('connected', {});
    await wait(900);
    assert.equal(stateCalls(), 1, 'probe at otherHotelsOnlyRev must not refetch');
    assert.equal(getClientKnownStateRevision(), 5);

    // Event including viewed hotel-7 -> +1 refetch
    serverRevision = 7;
    es.emit('state_changed', { revision: 7, hotelIds: ['hotel-2', 'hotel-7'] });
    await wait(900);
    assert.equal(stateCalls(), 2, 'viewed hotel event must refetch');
    assert.equal(getClientKnownStateRevision(), 7);

    // Global event (hotelIds: null) -> +1 refetch
    serverRevision = 8;
    es.emit('state_changed', { revision: 8, hotelIds: null });
    await wait(900);
    assert.equal(stateCalls(), 3, 'global event must refetch');
    assert.equal(getClientKnownStateRevision(), 8);

    // Probe discovers unseen revision 9 -> +1 refetch
    serverRevision = 9;
    es.emit('connected', {});
    await wait(900);
    assert.equal(stateCalls(), 4, 'probe at unseen revision must refetch');
    assert.equal(getClientKnownStateRevision(), 9);

    // (b) Portal tab: 6 events 300ms apart -> 0 fetches after ~3.3s, exactly 1 after ~7s
    g.window.location.pathname = '/superadmin/dashboard';
    const beforeBurst = stateCalls();
    for (let i = 1; i <= 6; i++) {
      serverRevision = 9 + i;
      es.emit('state_changed', { revision: serverRevision, hotelIds: [`hotel-${i}`] });
      if (i < 6) await wait(300);
    }
    // ~1.5s elapsed since first event; wait 1.8s more (~3.3s total < 5s debounce)
    await wait(1800);
    assert.equal(stateCalls(), beforeBurst, 'portal must coalesce burst and not fetch before 5s');

    // Wait 3.7s more (~7.0s total > 5s debounce)
    await wait(3700);
    assert.equal(stateCalls(), beforeBurst + 1, 'portal must fetch exactly once after 5s debounce');
    const lastStateUrl = [...fullUrls].reverse().find((u) => u.startsWith('/api/db/state')) || '';
    assert.doesNotMatch(lastStateUrl, /[?&]hotelId=/, 'portal tab must NOT pass hotelId query filter');
    assert.equal(getClientKnownStateRevision(), 15);
  } finally {
    stop();
  }
});
