import React, { useState } from 'react';
import { FileCheck, FileText, Sparkles } from 'lucide-react';
import EventBanquetHallPanel from './EventBanquetHallPanel';
import HallInvoiceModal from '../../../banquet/HallInvoiceModal';
import { PAY_METHODS } from '../../../banquet/BanquetModal';
import { formatDdmmyyyy, getTodayDateStr } from '../utils/checkInDates';
import type { ScreenModel } from '../types';

const inr = (n: number) => `₹${(Math.round((Number(n) || 0) * 100) / 100).toLocaleString('en-IN')}`;
const input = 'w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs bg-white';
const card = 'bg-white border border-[#DCE3EC] rounded-2xl shadow-xs p-5 space-y-4';
const heading = 'text-sm sm:text-base font-serif font-bold text-[#263449]';

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <label className="space-y-1 block">
    <span className="text-xs font-bold text-[#263449] block">{label}</span>
    {children}
  </label>
);

const Line: React.FC<{ k: string; v: string; bold?: boolean }> = ({ k, v, bold }) => (
  <div className={`flex justify-between gap-3 text-xs ${bold ? 'font-extrabold text-[#263449] border-t border-[#DCE3EC] pt-1.5' : 'text-slate-600'}`}>
    <span>{k}</span>
    <span>{v}</span>
  </div>
);

/** Event booking of a banquet hall alone: no room is asked for, and the hall gets its own invoice. */
export default function HallOnlyBookingForm({ model }: { model: ScreenModel }) {
  const {
    checkInDate, handleArrivalDateChange, groupName, setGroupName, eventVenueName, setEventVenueName, guestName,
    setGuestName, mobile, setMobile, emailAddress, setEmailAddress, address, setAddress, companyName, setCompanyName,
    gstNumber, setGstNumber, hallObj, hallOnlyBill, hallOnlyWithGst, setHallOnlyWithGst, hallGstAllowed,
    hallDiscount, setHallDiscount, hallAdvance, setHallAdvance, hallPayMethod, setHallPayMethod,
  } = model;

  return (
    <div className="space-y-4" data-testid="hall-only-form">
      <section className={card}>
        <div>
          <h3 className={heading}>Event &amp; hall</h3>
          <p className="text-xs text-slate-500">No room is needed for a hall-only booking</p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Event date *">
            <input className={input} type="date" min={getTodayDateStr()} value={checkInDate} onChange={e => handleArrivalDateChange(e.target.value)} data-field="eventDate" />
          </Field>
          <Field label="Event / function name">
            <input className={input} value={groupName} onChange={e => setGroupName(e.target.value)} placeholder="e.g. Sharma Wedding" data-field="eventName" />
          </Field>
          <Field label="Notes (decoration, DJ, projector...)">
            <input className={input} value={eventVenueName} onChange={e => setEventVenueName(e.target.value)} placeholder="Optional" />
          </Field>
        </div>
        <EventBanquetHallPanel model={model} />
      </section>

      <section className={card}>
        <h3 className={heading}>Host details</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Field label="Name *">
            <input className={input} required value={guestName} onChange={e => setGuestName(e.target.value)} placeholder="e.g. Rajesh Sharma" data-field="host" />
          </Field>
          <Field label="Mobile *">
            <input className={input} type="tel" required value={mobile} onChange={e => setMobile(e.target.value)} placeholder="98XXXXXXXX" data-field="mobile" />
          </Field>
          <Field label="Email">
            <input className={input} type="email" value={emailAddress} onChange={e => setEmailAddress(e.target.value)} placeholder="guest@email.com" />
          </Field>
          <Field label="Address">
            <input className={input} value={address} onChange={e => setAddress(e.target.value)} placeholder="Printed on the invoice" />
          </Field>
          <Field label="Company">
            <input className={input} value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Optional" />
          </Field>
          <Field label="Company GSTIN">
            <input className={`${input} font-mono`} value={gstNumber} onChange={e => setGstNumber(e.target.value.toUpperCase())} placeholder="Optional" />
          </Field>
        </div>
      </section>

      <section className={card}>
        <h3 className={heading}>Hall bill &amp; payment</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-3">
            {hallGstAllowed && (
              <label className="flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer">
                <input type="checkbox" checked={hallOnlyWithGst} onChange={e => setHallOnlyWithGst(e.target.checked)} data-field="hallGst" />
                Bill with GST{hallObj ? ` (${hallObj.gstRate}%)` : ''}
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="Discount ₹">
                <input className={input} type="number" min={0} value={hallDiscount} onChange={e => setHallDiscount(e.target.value)} placeholder="0" data-field="hallDiscount" />
              </Field>
              <Field label="Advance received ₹">
                <input className={input} type="number" min={0} value={hallAdvance} onChange={e => setHallAdvance(e.target.value)} placeholder="0" data-field="hallAdvance" />
              </Field>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {PAY_METHODS.map(m => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setHallPayMethod(m)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                    hallPayMethod === m
                      ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white border-[color:var(--ds-accent,#C49A3A)]'
                      : 'bg-white text-[#263449] border-[#DCE3EC]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          <div className="bg-[#F4F6F9] rounded-xl p-3 space-y-1.5" data-testid="hall-only-bill">
            <Line k="Hall rent" v={inr(hallOnlyBill.hallRent)} />
            <Line k="Food" v={inr(hallOnlyBill.foodAmount)} />
            {hallOnlyBill.discount > 0 && <Line k="Discount" v={`− ${inr(hallOnlyBill.discount)}`} />}
            {hallOnlyBill.gstRate > 0 && <Line k={`GST ${hallOnlyBill.gstRate}% (CGST + SGST)`} v={inr(hallOnlyBill.gstAmount)} />}
            <Line k="Total" v={inr(hallOnlyBill.total)} bold />
            <Line k="Balance after advance" v={inr(Math.max(0, hallOnlyBill.total - (Number(hallAdvance) || 0)))} />
          </div>
        </div>
        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          data-testid="hall-only-save"
        >
          <FileCheck className="w-4 h-4 text-white" /> Confirm Hall Booking
        </button>
      </section>
    </div>
  );
}

/** Shown after a hall-only booking is saved, with its invoice one tap away. */
export function HallBookingSaved({ model }: { model: ScreenModel }) {
  const { savedHallBooking: b, setSavedHallBooking } = model;
  const [showInvoice, setShowInvoice] = useState(false);
  if (!b) return null;
  return (
    <div className="bg-emerald-50 border-2 border-emerald-400 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 no-print" data-testid="hall-booking-saved">
      <div className="text-xs text-emerald-900 space-y-1">
        <div className="text-sm font-serif font-bold text-emerald-950 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4" /> Hall booked — {b.bookingNumber}
        </div>
        <div>
          {b.hallName} • {formatDdmmyyyy(b.eventDate)} ({b.eventTime}) • {b.guestOrGroupName} • Total <b>{inr(b.totalAmount)}</b> • Paid <b>{inr(b.advanceAmount)}</b>
        </div>
      </div>
      <div className="flex gap-2 shrink-0">
        <button type="button" onClick={() => setShowInvoice(true)} className="px-3 py-1.5 rounded-lg bg-slate-900 text-amber-400 text-xs font-bold cursor-pointer" data-testid="hall-saved-invoice">
          <FileText className="w-3.5 h-3.5 inline mr-1" /> Hall Invoice
        </button>
        <button type="button" onClick={() => setSavedHallBooking(null)} className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-900 text-xs font-bold cursor-pointer">
          Dismiss
        </button>
      </div>
      {showInvoice && <HallInvoiceModal booking={b} onClose={() => setShowInvoice(false)} />}
    </div>
  );
}
