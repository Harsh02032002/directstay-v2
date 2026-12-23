/**
 * Stay-level refund guard: how much money can still be given back to a guest for one stay.
 *
 * A refund is only possible out of money the guest actually paid for this stay, minus what was already
 * refunded, minus what the stay's bill still needs. Refunds are counted from both places they are
 * recorded: negative payments on the booking / check-in, and Guest Refund vouchers in Finance (an older
 * re-issue wrote only the voucher). A voucher and a negative payment of the same amount for the same stay
 * are the same refund and are counted once.
 */

type AnyRec = Record<string, any>;

const r2 = (n: number): number => Math.round((Number(n) || 0) * 100) / 100;

export interface StayRefundRoomInput {
  /** Ids that identify the stay: booking id, booking number, check-in id. */
  stayKeys: Array<string | null | undefined>;
  /** Invoice numbers issued for this stay (any status), used to find refund vouchers that name one. */
  stayInvoiceNumbers: Array<string | null | undefined>;
  /** Server-stored payments of the stay (booking + check-in, already de-duplicated). Refunds are negative. */
  payments: Array<{ id?: string; amount?: number | string } | null | undefined>;
  /** The hotel's Finance vouchers. */
  vouchers: AnyRec[];
  /** The least the guest still owes for the whole stay. Pass 0 to cap refunds at money received only. */
  stayGrandTotal: number;
}

export interface StayRefundRoom {
  received: number;
  alreadyRefunded: number;
  maxRefund: number;
}

export function isGuestRefundVoucher(v: AnyRec | null | undefined): boolean {
  if (!v) return false;
  const st = String(v.status || '').toLowerCase().trim();
  if (st === 'cancelled' || st === 'void' || st === 'rejected') return false;
  return (
    String(v.sourceType || '').toLowerCase() === 'refund' ||
    String(v.category || '').toLowerCase().trim() === 'guest refund'
  );
}

export function stayRefundRoom(input: StayRefundRoomInput): StayRefundRoom {
  const keys = new Set(input.stayKeys.filter(Boolean).map((k) => String(k).trim()).filter(Boolean));
  const invNos = input.stayInvoiceNumbers
    .filter(Boolean)
    .map((n) => String(n).trim().toUpperCase())
    .filter((n) => n.length >= 5);

  let received = 0;
  const negativePayments: number[] = [];
  const negativeIds = new Set<string>();
  for (const p of input.payments) {
    if (!p) continue;
    const amt = r2(Number(p.amount || 0));
    if (amt > 0) received = r2(received + amt);
    else if (amt < 0) {
      negativePayments.push(-amt);
      if (p.id) negativeIds.add(String(p.id));
    }
  }

  const linkedVouchers = (Array.isArray(input.vouchers) ? input.vouchers : []).filter((v) => {
    if (!isGuestRefundVoucher(v)) return false;
    if ([v.bookingId, v.checkinId, v.checkInId, v.sourceId].some((k) => k && keys.has(String(k)))) return true;
    const text = `${v.narration || ''} ${v.description || ''} ${v.referenceNumber || v.referenceNo || ''}`.toUpperCase();
    return invNos.some((n) => text.includes(n));
  });

  // Pair each voucher with its negative payment (same refund recorded twice) so it counts once.
  const unmatchedNegatives = [...negativePayments];
  let voucherOnly = 0;
  for (const v of linkedVouchers) {
    const amt = r2(Number(v.amount || 0));
    if (amt <= 0) continue;
    const pairedId = String(v.refundPaymentId || '').trim() || String(v.id || '').replace(/^VCH-/, '');
    if (pairedId && negativeIds.has(pairedId)) {
      const i = unmatchedNegatives.findIndex((n) => Math.abs(n - amt) < 0.01);
      if (i >= 0) unmatchedNegatives.splice(i, 1);
      continue;
    }
    const i = unmatchedNegatives.findIndex((n) => Math.abs(n - amt) < 0.01);
    if (i >= 0) unmatchedNegatives.splice(i, 1);
    else voucherOnly = r2(voucherOnly + amt);
  }

  const alreadyRefunded = r2(negativePayments.reduce((s, n) => s + n, 0) + voucherOnly);
  const maxRefund = Math.max(0, r2(received - alreadyRefunded - Math.max(0, Number(input.stayGrandTotal) || 0)));
  return { received, alreadyRefunded, maxRefund };
}
