import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText } from 'lucide-react';
import { useAppShell } from '../../app/app-shell/context';
import { showToast } from '@directstay/shared/lib/toast';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';
import { type BanquetSlot, SLOT_LABEL, isHallBooking } from '@directstay/shared/banquet/banquet';
import { buildHallInvoiceRecord, findHallInvoice, hasOwnHallBill } from '@directstay/shared/banquet/hallInvoice';
import { Modal, PAY_METHODS } from './BanquetModal';
import HallInvoiceModal from './HallInvoiceModal';

const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const btn = 'px-3 py-2 rounded-xl font-bold text-xs disabled:opacity-50';
const ddmmyyyy = (ymd: string) => (/^\d{4}-\d{2}-\d{2}$/.test(ymd) ? `${ymd.slice(8, 10)}-${ymd.slice(5, 7)}-${ymd.slice(0, 4)}` : ymd);
const nowTimeLabel = () =>
  new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
const statusOf = (b: any) => String(b?.status || '');

/** The hotel's hall bookings with settle, cancel and invoice. Used on Banquet Halls and on Event Bookings. */
export default function HallBookingsList({ hideWhenEmpty = false }: { hideWhenEmpty?: boolean }) {
  const shell = useAppShell();
  const hotelId: string = shell.effectiveTenantHotelId || shell.selectedHotelId || shell.activeHotelObj?.id || '';
  const allAdvance: any[] = useMemo(
    () => (Array.isArray(shell.posAdvanceBookings) ? shell.posAdvanceBookings : []).filter((b: any) => !b.hotelId || b.hotelId === hotelId),
    [shell.posAdvanceBookings, hotelId]
  );
  const hallBookings = useMemo(
    () => allAdvance.filter(isHallBooking).sort((a, b) => String(b.eventDate || '').localeCompare(String(a.eventDate || ''))),
    [allAdvance]
  );
  const [settling, setSettling] = useState<any | null>(null);
  const [settleMethod, setSettleMethod] = useState('Cash');
  const [show, setShow] = useState<'upcoming' | 'all'>('upcoming');
  const [invoiceFor, setInvoiceFor] = useState<any | null>(null);
  const today = getTodayIst();

  const audit = (action: string, details: string) => {
    try {
      shell.handleAddAuditLogDirectly?.(action, details);
    } catch {
      /* audit is best effort */
    }
  };

  const replaceInvoice = (bookingId: string, fn: (inv: any) => any) => {
    const inv = findHallInvoice(shell.invoices, bookingId);
    if (inv) shell.handleUpdateInvoices(shell.invoices.map((i: any) => (i.id === inv.id ? fn(inv) : i)));
  };

  const updateBooking = (id: string, fn: (b: any) => any) => {
    shell.handleUpdatePosAdvanceBookings(allAdvance.map((b) => (b.id === id ? fn(b) : b)));
  };

  const settle = () => {
    const b = settling;
    if (!b) return;
    const bal = Number(b.balanceAmount) || 0;
    const paidBooking = (x: any) => ({
      ...x,
      advanceAmount: Number(x.totalAmount) || 0,
      balanceAmount: 0,
      paymentStatus: 'Paid',
      status: 'Completed',
      payments: [
        ...(Array.isArray(x.payments) ? x.payments : []),
        ...(bal > 0
          ? [{ id: `FAP-${Date.now()}`, method: settleMethod, amount: bal, date: today, time: nowTimeLabel(), recordedBy: shell.loggedInUser || 'Admin', paymentType: 'Balance' }]
          : []),
      ],
    });
    const settled = paidBooking(b);
    updateBooking(b.id, () => settled);
    // An invoice made while money was due now shows the full payment.
    replaceInvoice(b.id, (inv) =>
      buildHallInvoiceRecord({ booking: settled, hotel: shell.activeHotelObj, hotelId, id: inv.id, invoiceNumber: inv.invoiceNumber, dateCreated: inv.dateCreated })
    );
    audit('Banquet Hall Booking Settled', `${b.bookingNumber}: ${inr(bal)} by ${settleMethod}`);
    showToast(`${inr(bal)} received for ${b.bookingNumber}.`, 'success');
    setSettling(null);
  };

  const cancelBooking = (b: any) => {
    if (!window.confirm(`Cancel ${b.bookingNumber} (${b.hallName} on ${ddmmyyyy(b.eventDate)})? The hall becomes free again.`)) return;
    updateBooking(b.id, (x) => ({ ...x, status: 'Cancelled' }));
    replaceInvoice(b.id, (inv) => ({ ...inv, invoiceStatus: 'Cancelled' }));
    audit('Banquet Hall Booking Cancelled', `${b.bookingNumber} ${b.hallName} ${b.eventDate}`);
  };

  const list = show === 'upcoming' ? hallBookings.filter((b) => String(b.eventDate || '') >= today && statusOf(b) !== 'Cancelled') : hallBookings;

  const invoiceButton = (b: any) => (
    <button type="button" className={`${btn} bg-slate-900 text-amber-400`} onClick={() => setInvoiceFor(b)} data-hall-invoice={b.bookingNumber}>
      <FileText className="w-3.5 h-3.5 inline mr-1" /> Invoice
    </button>
  );

  if (hideWhenEmpty && hallBookings.length === 0) return null;

  return (
    <>
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden" id="banquet-bookings">
        <div className="flex items-center gap-2 p-3 border-b border-slate-100 text-xs">
          <span className="font-bold text-slate-900 mr-2">Hall bookings</span>
          {(['upcoming', 'all'] as const).map((k) => (
            <button key={k} type="button" onClick={() => setShow(k)} className={`px-3 py-1.5 rounded-lg font-bold ${show === k ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}>
              {k === 'upcoming' ? 'Upcoming' : 'All'}
            </button>
          ))}
        </div>
        {list.length === 0 && <div className="p-8 text-center text-slate-400 text-xs">No hall bookings here.</div>}
        <div className="divide-y divide-slate-100">
          {list.map((b) => {
            const st = statusOf(b);
            const bal = Number(b.balanceAmount) || 0;
            return (
              <div key={b.id} className="p-4 text-xs space-y-1" data-booking={b.bookingNumber}>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-extrabold text-slate-900">{b.bookingNumber}</span>
                  <span className="font-bold">{b.hallName}</span>
                  <span className="text-slate-500">
                    {ddmmyyyy(b.eventDate)} · {b.eventTime || SLOT_LABEL[(b.slot as BanquetSlot) || 'full']}
                  </span>
                  <span className={`px-2 py-0.5 rounded-full font-bold ${st === 'Cancelled' ? 'bg-rose-50 text-rose-700' : st === 'Completed' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>{st || 'Confirmed'}</span>
                  <span className="ml-auto font-bold">
                    {b.billedOnStay
                      ? `On room bill${b.billedStayId ? ` (${b.billedStayId})` : ''} · collect at check-out`
                      : `Total ${inr(b.totalAmount)} · Paid ${inr(b.advanceAmount)} · Balance ${inr(bal)}`}
                  </span>
                </div>
                <div className="text-slate-600">
                  {b.eventName || b.eventType} · {b.guestOrGroupName} ({b.mobile}) · {b.pax} guests{b.focPax ? ` (${b.focPax} FOC)` : ''}
                  {Array.isArray(b.linkedRoomBookingIds) && b.linkedRoomBookingIds.length ? ` · Rooms booking: ${b.linkedRoomBookingIds.join(', ')}` : ''}
                </div>
                {String(b.menuCuisine || b.menuSummary || '').trim() && (
                  <div className="text-slate-700 whitespace-pre-line" data-testid="hall-booking-menu">
                    <b>Menu:</b> {String(b.menuCuisine || b.menuSummary).trim()}
                  </div>
                )}
                {String(b.eventRemarks || '').trim() && (
                  <div className="text-slate-600 whitespace-pre-line" data-testid="hall-booking-remarks">
                    <b>Remarks:</b> {String(b.eventRemarks).trim()}
                  </div>
                )}
                <div className="text-slate-500">
                  Hall {inr(b.hallRent)} + Food {inr(b.foodAmount)}
                  {Array.isArray(b.extraCharges) && b.extraCharges.length
                    ? ` + Extras ${inr(b.extraCharges.reduce((x: number, c: any) => x + (Number(c?.amount) || 0), 0))}`
                    : ''}
                  {Number(b.discount) > 0 ? ` − Discount ${inr(b.discount)}` : ''} · GST {inr(b.gstAmount)} · Total {inr(b.totalAmount)}
                  {b.isNc ? ' · NC' : ''}
                </div>
                {!b.billedOnStay && st !== 'Cancelled' && st !== 'Completed' && (
                  <div className="flex gap-2 pt-1">
                    <button type="button" className={`${btn} bg-emerald-600 text-white`} onClick={() => { setSettling(b); setSettleMethod('Cash'); }} data-settle>
                      Settle {inr(bal)}
                    </button>
                    <button type="button" className={`${btn} bg-white border border-rose-200 text-rose-700`} onClick={() => cancelBooking(b)}>
                      Cancel
                    </button>
                    {invoiceButton(b)}
                  </div>
                )}
                {hasOwnHallBill(b) && st === 'Completed' && <div className="flex gap-2 pt-1">{invoiceButton(b)}</div>}
              </div>
            );
          })}
        </div>
      </div>

      {settling && (
        <Modal title={`Settle ${settling.bookingNumber}`} onClose={() => setSettling(null)}>
          <div className="text-xs space-y-3">
            <div>
              Balance to receive: <b>{inr(settling.balanceAmount)}</b>
            </div>
            <div className="flex gap-2 flex-wrap">
              {PAY_METHODS.map((m) => (
                <button key={m} type="button" onClick={() => setSettleMethod(m)} className={`${btn} ${settleMethod === m ? 'bg-slate-900 text-amber-400' : 'bg-slate-100 text-slate-700'}`}>
                  {m}
                </button>
              ))}
            </div>
            <button type="button" className={`${btn} bg-emerald-600 text-white w-full py-2.5`} onClick={settle} id="banquet-settle-save">
              <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" /> Receive & Complete
            </button>
          </div>
        </Modal>
      )}

      {invoiceFor && <HallInvoiceModal booking={invoiceFor} onClose={() => setInvoiceFor(null)} />}
    </>
  );
}
