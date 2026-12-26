import React from 'react';
import { UserRound } from 'lucide-react';
import { getDayName } from '../../../../shared/lib/formatters';
import type { CheckoutClearanceModel } from '../hooks/useCheckoutClearance';

const inputCls =
  'w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold text-[#263449] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]';
const labelCls = 'block text-[10px] font-mono uppercase font-bold text-slate-500 mb-0.5';

/** Guest name, company, GSTIN, address and check-in / check-out date-time: printed on the final bill. */
export default function GuestStayDetails({ model }: { model: CheckoutClearanceModel }) {
  const {
    guestDetails, setGuestDetail, guestEdits, guestDetailsError, coCheckOutDate, setCoCheckOutDate,
    autoCheckOutDate, maxCheckOutDate, checkInDate, checkOutDate,
  } = model;
  const changed = Object.keys(guestEdits).length > 0 || coCheckOutDate !== autoCheckOutDate;
  const inDate = String(checkInDate).slice(0, 10);

  return (
    <div className="p-3.5 rounded-xl bg-white border border-slate-200 space-y-2.5" data-testid="checkout-guest-details">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase font-bold text-[#263449] flex items-center gap-1.5">
          <UserRound className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
          Guest &amp; Stay Details (printed on the bill)
        </span>
        {changed && (
          <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-200 text-[9.5px] font-mono font-bold">
            Changed: saved at check-out
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label>
          <span className={labelCls}>Guest Name</span>
          <input
            data-testid="checkout-guest-name"
            className={inputCls}
            value={guestDetails.guestName}
            onChange={(e) => setGuestDetail('guestName', e.target.value)}
          />
        </label>
        <label>
          <span className={labelCls}>Company Name</span>
          <input
            data-testid="checkout-guest-company"
            className={inputCls}
            value={guestDetails.companyName}
            placeholder="For a company bill"
            onChange={(e) => setGuestDetail('companyName', e.target.value)}
          />
        </label>
        <label>
          <span className={labelCls}>GST Number (GSTIN)</span>
          <input
            data-testid="checkout-guest-gstin"
            className={`${inputCls} uppercase font-mono`}
            value={guestDetails.gstNumber}
            maxLength={15}
            placeholder="e.g. 10AAACB1111C1Z2"
            onChange={(e) => setGuestDetail('gstNumber', e.target.value.toUpperCase())}
          />
        </label>
        <label className="sm:col-span-3">
          <span className={labelCls}>Address</span>
          <input
            data-testid="checkout-guest-address"
            className={inputCls}
            value={guestDetails.address}
            onChange={(e) => setGuestDetail('address', e.target.value)}
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>
          <span className={labelCls}>Check-In Date</span>
          <div className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700">
            {inDate} ({getDayName(inDate).slice(0, 3)})
          </div>
        </div>
        <label>
          <span className={labelCls}>Check-In Time</span>
          <input
            type="time"
            data-testid="checkout-checkin-time"
            className={inputCls}
            value={guestDetails.checkInTime}
            onChange={(e) => setGuestDetail('checkInTime', e.target.value)}
          />
        </label>
        <label>
          <span className={labelCls}>Check-Out Date</span>
          <input
            type="date"
            data-testid="checkout-checkout-date"
            className={inputCls}
            value={coCheckOutDate}
            min={inDate}
            max={maxCheckOutDate}
            onChange={(e) => setCoCheckOutDate(e.target.value)}
          />
        </label>
        <label>
          <span className={labelCls}>Check-Out Time</span>
          <input
            type="time"
            data-testid="checkout-checkout-time"
            className={inputCls}
            value={guestDetails.checkOutTime}
            onChange={(e) => setGuestDetail('checkOutTime', e.target.value)}
          />
        </label>
      </div>

      <p className="text-[10px] text-slate-500">
        Booked check-out: {String(checkOutDate).slice(0, 10)}. Nights and the room charge follow the check-out date and
        check-in time shown here; use Billable Nights below to bill a different number of nights.
      </p>
      {guestDetailsError && (
        <p className="text-[11px] font-bold text-rose-700" data-testid="checkout-guest-details-error">
          {guestDetailsError}
        </p>
      )}
    </div>
  );
}
