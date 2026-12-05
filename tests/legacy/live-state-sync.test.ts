/**
 * Live state sync must not refetch the whole state for a revision the browser already has. On page load the stream's
 * connect-time revision probe can answer just before the first state load does; the refetch it schedules is then
 * skipped once that load brings the same revision (it used to download /api/db/state a second time).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

// Minimal browser globals (installed before the module is loaded)
const store = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => (m.has(k) ? m.get(k)! : null), setItem: (k: string, v: string) => void m.set(k, String(v)), removeItem: (k: string) => void m.delete(k), clear: () => m.clear() };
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
  location: { pathname: '/admin', search: '' },
};
g.document = { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} };
g.sessionStorage = store();
g.localStorage = store();
g.sessionStorage.setItem('pms_session_token', 'tok-1');
g.sessionStorage.setItem('pms_role', 'Admin');
g.sessionStorage.setItem('pms_hotel_id', 'hotel-1');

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
g.fetch = async (url: string) => {
  calls.push(String(url).split('?')[0]);
  const body = String(url).startsWith('/api/db/revision')
    ? { success: true, revision: serverRevision }
    : { success: true, data: { _stateRevision: serverRevision, hotels: [] } };
  return { ok: true, status: 200, text: async () => JSON.stringify(body), json: async () => body };
};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const stateCalls = () => calls.filter((c) => c === '/api/db/state').length;

test('page load: the connect-time revision probe does not cause a second full state download', async () => {
  const { startLiveStateSync } = await import('../../apps/web/src/data/liveStateSync');
  const { fetchAllFromSupabase } = await import('../../apps/web/src/data/supabaseClient');
  const applied: Array<Record<string, any>> = [];
  const stop = startLiveStateSync({ onRemoteState: (d) => applied.push(d) });
  try {
    const es = FakeEventSource.last!;
    // The stream connects and its revision probe answers before the first state load finishes
    es.emit('connected', {});
    await wait(20);
    assert.deepEqual(calls, ['/api/db/revision']);
    await fetchAllFromSupabase(); // the app's first state load (revision 5)
    await wait(900);
    assert.equal(stateCalls(), 1, 'only the first load downloaded the state');
    assert.equal(applied.length, 0);

    // Another device writes: revision 6 is newer, so the state is refetched once
    serverRevision = 6;
    es.emit('state_changed', { revision: 6 });
    await wait(900);
    assert.equal(stateCalls(), 2);
    assert.equal(applied.length, 1);

    // Same revision again (e.g. our own write echoed back): nothing to fetch
    es.emit('state_changed', { revision: 6 });
    await wait(900);
    assert.equal(stateCalls(), 2);

    // An event without a revision still refetches (unknown change)
    es.emit('state_changed', {});
    await wait(900);
    assert.equal(stateCalls(), 3);
  } finally {
    stop();
  }
});
