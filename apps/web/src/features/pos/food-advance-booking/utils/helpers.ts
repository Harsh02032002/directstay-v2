import { FoodAdvanceBooking, FoodAdvancePaymentEntry } from '@directstay/shared/types/pms';

export interface FoodAdvanceBookingPanelProps {
  bookings: FoodAdvanceBooking[];
  hotelName?: string;
  loggedInUser?: string;
  foodGstRate?: number;
  availableTables?: string[];
  onUpdateBookings: (updated: FoodAdvanceBooking[]) => void;
  onCreatePosOrderFromAdvance?: (adv: FoodAdvanceBooking) => void;
  initialEditBookingId?: string | null;
  onClearInitialEdit?: () => void;
}

export interface SplitRowDraft {
  id: string;
  method: 'Cash' | 'UPI' | 'Card' | 'Bank' | 'Voucher';
  amount: string;
  reference: string;
  date: string;
}

export const getIstTodayStr = (): string => {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const y = parts.find((p) => p.type === 'year')?.value;
    const m = parts.find((p) => p.type === 'month')?.value;
    const d = parts.find((p) => p.type === 'day')?.value;
    if (y && m && d) return `${y}-${m}-${d}`;
  } catch {}
  return new Date().toISOString().split('T')[0];
};

export const PAYMENT_MODES: SplitRowDraft['method'][] = ['Cash', 'UPI', 'Card', 'Bank', 'Voucher'];

export function resolveDominantPaymentMethod(payments: FoodAdvancePaymentEntry[]): string {
  const valid = payments.filter((p) => Number(p.amount) > 0);
  if (valid.length === 0) return 'Cash';
  const distinct = new Set(valid.map((p) => p.method));
  if (distinct.size > 1) return 'Split Payment';
  return valid[0].method;
}

export function buildFoodAdvanceReceiptHtml(
  item: FoodAdvanceBooking,
  hotelName: string,
  loggedInUser: string
): string {
    const payments =
      Array.isArray(item.payments) && item.payments.length > 0
        ? item.payments
        : Number(item.advanceAmount || 0) > 0
        ? [{ id: '1', method: item.paymentMethod || 'Cash', amount: item.advanceAmount, date: item.bookingDate, paymentType: 'Advance' as const }]
        : [];

    const paymentRowsHtml =
      payments.length > 0
        ? payments
            .map(
              (p) => `
          <tr>
            <td style="padding:6px 8px;border-bottom:1px solid #eee;">${p.date || item.bookingDate}</td>
            <td style="padding:6px 8px;border-bottom:1px solid #eee;font-weight:700;">${p.method}</td>
            <td style="padding:6px 8px;border-bottom:1px solid #eee;">${p.paymentType || 'Advance'} ${p.reference ? `(${p.reference})` : ''}</td>
            <td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right;font-weight:700;">₹${Number(p.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
          </tr>`
            )
            .join('')
        : `<tr><td colspan="4" style="padding:8px;text-align:center;color:#777;">No payments collected yet</td></tr>`;

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Advance Food Receipt - ${item.bookingNumber}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #111; margin: 20px auto; max-width: 680px; font-size: 12px; }
    .box { border: 1.5px solid #222; border-radius: 10px; padding: 20px; }
    .header { display: flex; justify-content: space-between; border-bottom: 2px solid #222; padding-bottom: 10px; margin-bottom: 14px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 14px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #f3f4f6; text-align: left; padding: 6px 8px; font-size: 11px; text-transform: uppercase; border-bottom: 1.5px solid #ccc; }
    .totals { margin-top: 14px; border-top: 1.5px solid #222; padding-top: 10px; }
    .totals-row { display: flex; justify-content: space-between; padding: 3px 0; }
    .grand { font-size: 15px; font-weight: 800; border-top: 1px dashed #999; padding-top: 6px; margin-top: 4px; }
  </style>
</head>
<body>
  <div class="box">
    <div class="header">
      <div>
        <div style="font-size:18px;font-weight:800;">${hotelName}</div>
        <div style="font-size:11px;color:#555;">POS Advance Food Booking &amp; Payment Receipt</div>
      </div>
      <div style="text-align:right;">
        <div style="font-weight:800;">Booking #: ${item.bookingNumber}</div>
        <div style="font-size:11px;color:#555;">Receipt #: ${item.receiptNumber || `RCP-${item.bookingNumber}`}</div>
        <div style="font-size:11px;color:#555;">Date: ${item.bookingDate}</div>
      </div>
    </div>
    <div class="grid">
      <div><strong>Guest / Group:</strong> ${item.guestOrGroupName}</div>
      <div><strong>Contact:</strong> ${item.mobile || 'N/A'}</div>
      <div><strong>Event Date &amp; Time:</strong> ${item.eventDate} ${item.eventTime || ''}</div>
      <div><strong>Table / Venue:</strong> ${item.tableNumber || 'Banquet'} (${item.bookingType || 'Reservation'})</div>
      <div><strong>Meals &amp; Pax:</strong> ${(item.meals || []).join(', ')} • ${item.pax} Pax (FOC: ${item.focPax || 0})</div>
      <div><strong>Cuisine:</strong> ${item.menuCuisine} (${(item.mealTypes || []).join('/')})</div>
    </div>

    <div style="font-weight:700;margin-top:10px;">Payment Breakdown (Hybrid / Split Receipt)</div>
    <table>
      <thead>
        <tr>
          <th>Date</th>
          <th>Method</th>
          <th>Type / Reference</th>
          <th style="text-align:right;">Amount (₹)</th>
        </tr>
      </thead>
      <tbody>${paymentRowsHtml}</tbody>
    </table>

    <div class="totals">
      <div class="totals-row"><span>Food Subtotal (${Math.max(0, (item.pax || 0) - (item.focPax || 0))} Pax × ₹${item.ratePerPax || 0})</span><span>₹${Number(item.subtotal ?? item.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
      ${
        Number(item.gstAmount || 0) > 0
          ? `<div class="totals-row"><span>CGST (${(Number(item.gstRate || 0) / 2).toFixed(1)}%) + SGST (${(Number(item.gstRate || 0) / 2).toFixed(1)}%)</span><span>₹${Number(item.gstAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>`
          : ''
      }
      <div class="totals-row grand"><span>Total Booking Value</span><span>₹${Number(item.totalAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
      <div class="totals-row" style="color:#065f46;font-weight:700;"><span>Total Paid (Advance + Settlements)</span><span>₹${Number(item.advanceAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
      <div class="totals-row" style="color:#b91c1c;font-weight:800;"><span>Balance Due</span><span>₹${Number(item.balanceAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span></div>
    </div>
    <div style="margin-top:18px;font-size:10.5px;color:#666;display:flex;justify-content:space-between;">
      <span>Confirmed By: ${item.confirmedBy || loggedInUser}</span>
      <span>Thank you for choosing ${hotelName}!</span>
    </div>
  </div>
</body>
</html>`;
  return html;
}
