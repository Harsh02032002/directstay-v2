// Beeps while a guest's QR-menu order waits for the staff to accept or reject it, as long as the POS screen is open.
// QR orders do not create a notification, so the bell alone would stay silent for them. The beep repeats every few
// seconds until every such order is accepted (moved to a kitchen stage), rejected (cancelled) or paid; an answer
// given on another computer stops it here too once the order data refreshes. The bell's speaker switch turns it off.
import { useEffect } from 'react';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { isNotificationBeepOn, playNotificationBeep } from './notificationBeep';
import { isQrOrderAwaitingResponse, QR_ORDER_BEEP_EVERY_MS } from '@directstay/shared/pos/qrOrderAlerts';

type OrderLike = Parameters<typeof isQrOrderAwaitingResponse>[0];

export function usePosQrOrderBeep(orders: OrderLike[], hotelId: string, enabled: boolean): void {
  const today = getTodayIst();
  const waitingKey = (orders || [])
    .filter((o) => isQrOrderAwaitingResponse(o, hotelId, today))
    .map((o) => o?.id || '')
    .sort()
    .join('|');

  useEffect(() => {
    if (!enabled || !waitingKey) return undefined;
    const ring = () => {
      if (isNotificationBeepOn()) playNotificationBeep();
    };
    ring();
    const timer = window.setInterval(ring, QR_ORDER_BEEP_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [waitingKey, enabled]);
}
