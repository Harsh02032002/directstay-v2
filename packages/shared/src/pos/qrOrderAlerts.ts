// Guest QR-menu orders that the staff has not yet accepted or rejected. The POS screen keeps beeping and shows an
// Accept / Reject bar while any such order is open (apps/web: usePosQrOrderBeep, PosQrOrderAlertBar).
/** True for an order a guest placed from the QR menu (the server stamps these with "Digital QR Menu"). */
function isGuestQrOrder(order: { orderNumber?: unknown; updatedBy?: unknown }): boolean {
  return order.updatedBy === 'Digital QR Menu' || String(order.orderNumber || '').startsWith('QR-');
}

/** How often the POS screen beeps while a guest QR order waits for an answer. */
export const QR_ORDER_BEEP_EVERY_MS = 4000;

type QrOrderLike = {
  id?: string;
  hotelId?: string;
  orderNumber?: unknown;
  updatedBy?: unknown;
  status?: unknown;
  kitchenStatus?: unknown;
  kotStatus?: unknown;
  paymentStatus?: unknown;
  voidedAt?: unknown;
  isHeld?: unknown;
  date?: unknown;
  dateTime?: unknown;
  createdAt?: unknown;
};

/**
 * True while a guest's QR order has no answer from the staff: it is still at the stage the QR menu gave it
 * (Pending / KOT Sent), is not cancelled, held or paid, and was placed today (India time). Accepting moves it to a
 * kitchen stage (Kitchen Accepted, Preparing, ...) and rejecting cancels it; either ends the wait.
 */
export function isQrOrderAwaitingResponse(order: QrOrderLike | null | undefined, hotelId: string, todayIst: string): boolean {
  if (!order || !isGuestQrOrder(order)) return false;
  if (hotelId && order.hotelId && order.hotelId !== hotelId) return false;
  // Same stage as the POS screen shows (hydrateOpsFinanceStaff): without a kitchen stage, "KOT Sent" counts as
  // waiting and anything else as served.
  const stage = String(
    order.kitchenStatus || order.kotStatus || (order.status === 'KOT Sent' ? 'KOT Sent' : order.status === 'Cancelled' ? 'Cancelled' : 'Served')
  ).trim();
  if (stage !== 'Pending' && stage !== 'KOT Sent') return false;
  if (order.status === 'Cancelled' || order.status === 'Settled' || order.voidedAt || order.isHeld) return false;
  if (order.paymentStatus === 'Paid') return false;
  const day = String(order.date || order.dateTime || order.createdAt || '').slice(0, 10);
  return Boolean(todayIst) && day === todayIst;
}
