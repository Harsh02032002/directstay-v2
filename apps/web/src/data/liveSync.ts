import { useEffect, useState } from 'react';
import type { ChangeEvent } from '@directstay/shared';
import { queryClient } from './queryClient';
import { getSessionToken } from './session';

/**
 * Listens to GET /api/events (Server-Sent Events). When another device saves something, the server sends
 * `change { collections: [...] }` and we refetch exactly those collections — every open screen updates.
 */
export function useLiveSync(): boolean {
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    const token = getSessionToken();
    if (!token) return;
    let es: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let delay = 2000;
    const open = () => {
      es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
      es.addEventListener('ready', () => {
        setConnected(true);
        delay = 2000;
        void queryClient.invalidateQueries(); // catch up on anything missed while disconnected
      });
      es.addEventListener('change', (e) => {
        const evt = JSON.parse((e as MessageEvent).data) as ChangeEvent;
        for (const c of evt.collections) void queryClient.invalidateQueries({ queryKey: [c] });
      });
      es.onerror = () => {
        setConnected(false);
        es?.close();
        retry = setTimeout(open, delay);
        delay = Math.min(delay * 2, 30_000);
      };
    };
    open();
    return () => {
      es?.close();
      if (retry) clearTimeout(retry);
    };
  }, []);
  return connected;
}
