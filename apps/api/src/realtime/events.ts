import type { Response, RequestHandler } from 'express';
import type { ChangeEvent, CollectionName } from '@directstay/shared';

/**
 * Server-Sent Events hub: after any write, the service calls `publish(hotelId, [collections])` and every open
 * screen of that hotel refetches those collections. This is what keeps all devices in sync without logout.
 */
export class EventHub {
  private clients = new Map<string, Set<Response>>();

  publish(hotelId: string, collections: CollectionName[]): ChangeEvent {
    const evt: ChangeEvent = { hotelId, collections, at: new Date().toISOString() };
    const payload = `event: change\ndata: ${JSON.stringify(evt)}\n\n`;
    for (const res of this.clients.get(hotelId) || []) {
      try {
        res.write(payload);
      } catch {
        /* dropped connection; cleaned up on close */
      }
    }
    return evt;
  }

  /** GET /api/events — requires auth middleware before it. */
  handler: RequestHandler = (req, res) => {
    const hotelId = req.auth!.hotelId;
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(`event: ready\ndata: {}\n\n`);
    const set = this.clients.get(hotelId) || new Set<Response>();
    set.add(res);
    this.clients.set(hotelId, set);
    const ping = setInterval(() => res.write(`: ping\n\n`), 25_000);
    req.on('close', () => {
      clearInterval(ping);
      set.delete(res);
    });
  };
}
