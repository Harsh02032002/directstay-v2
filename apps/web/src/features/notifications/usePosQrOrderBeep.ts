// Beeps when a guest places a new order from the QR menu while the POS screen is open. QR orders do not create a
// notification, so the bell alone would stay silent for them. Orders that were already there when the screen
// opened (or arrive with the first data load) are only remembered, never beeped for.
import { useEffect, useRef } from 'react';
import { isGuestQrOrder, isNotificationBeepOn, playNotificationBeep } from './notificationBeep';

type OrderLike = { id?: string; hotelId?: string; orderNumber?: unknown; updatedBy?: unknown; updatedAt?: string };

export function usePosQrOrderBeep(orders: OrderLike[], hotelId: string, enabled: boolean): void {
  const seenRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef<number>(Date.now());
  const idsKey = (orders || []).map((o) => o?.id || '').join('|');

  useEffect(() => {
    const seen = seenRef.current;
    let hasNew = false;
    for (const o of orders || []) {
      const id = o?.id;
      if (!id || seen.has(id)) continue;
      seen.add(id);
      if (!isGuestQrOrder(o)) continue;
      if (hotelId && o.hotelId && o.hotelId !== hotelId) continue;
      const at = Date.parse(o.updatedAt || '');
      if (Number.isFinite(at) && at >= mountedAtRef.current - 5000) hasNew = true;
    }
    if (hasNew && enabled && isNotificationBeepOn()) playNotificationBeep();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idsKey]);
}
