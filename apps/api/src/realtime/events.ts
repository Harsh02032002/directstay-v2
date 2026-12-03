import type { Response, RequestHandler } from 'express';
import type { ChangeEvent, CollectionName } from '@directstay/shared';

/**
 * Server-Sent Events hub for /api/v2/events: after a committed write, the service calls
 * `publish(hotelId, [collections])` and every open screen of THAT hotel refetches those collections. Clients only
 * ever receive their own hotel's events (the hotel comes from the session, see hotelScope()).
 * Each event has an increasing id (the browser ignores ids it has already handled) and `retry` tells the browser
 * to reconnect after 3 s if the connection drops.
 */
export class EventHub {
  private clients = new Map<string, Set<Response>>();
  private seq = 0;

  publish(hotelId: string, collections: CollectionName[]): ChangeEvent {
    const evt: ChangeEvent = { hotelId, collections, at: new Date().toISOString() };
    const id = `${Date.now().toString(36)}-${(++this.seq).toString(36)}`;
    const payload = `id: ${id}\nevent: change\ndata: ${JSON.stringify(evt)}\n\n`;
    for (const res of this.clients.get(hotelId) || []) {
      try {
        res.write(payload);
      } catch {
        /* dropped connection; cleaned up on close */
      }
    }
    return evt;
  }

  clientCount(): number {
    let n = 0;
    for (const set of this.clients.values()) n += set.size;
    return n;
  }

  /** Graceful shutdown: tell every browser to reconnect in 3 s (to the restarted server) and end the streams. */
  closeAll(): void {
    for (const set of this.clients.values()) {
      for (const res of set) {
        try {
          res.write('retry: 3000\nevent: reconnect\ndata: {}\n\n');
          res.end();
        } catch {
          /* already closed */
        }
      }
    }
    this.clients.clear();
  }

  /** GET /api/v2/events — requires auth + hotelScope before it. */
  handler: RequestHandler = (req, res) => {
    const hotelId = req.auth!.hotelId;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(`retry: 3000\nevent: ready\ndata: {}\n\n`);
    const set = this.clients.get(hotelId) || new Set<Response>();
    set.add(res);
    this.clients.set(hotelId, set);
    const ping = setInterval(() => res.write(`: ping\n\n`), 25_000);
    req.on('close', () => {
      clearInterval(ping);
      set.delete(res);
      if (set.size === 0 && this.clients.get(hotelId) === set) this.clients.delete(hotelId);
    });
  };
}
