import React, { useState } from 'react';
import { FileCheck, FileText, Sparkles } from 'lucide-react';
import BookingAndRoomDetails from './BookingAndRoomDetails';
import HallInvoiceModal from '../../../banquet/HallInvoiceModal';
import { PAY_METHODS } from '../../../banquet/BanquetModal';
import { formatDdmmyyyy } from '../utils/checkInDates';
import type { ScreenModel } from '../types';
import CheckInStayDates from './CheckInStayDates';
import CheckInGuestDetails from './CheckInGuestDetails';
import CheckInAdditionalGuests from './CheckInAdditionalGuests';
import CheckInTravelAgent from './CheckInTravelAgent';

const GST_MODES: { id: 'non_gst' | 'gst_extra' | 'including_gst'; title: string; sub: string; badge: string }[] = [
  { id: 'non_gst', title: '1. Non-GST (0%)', sub: 'Bill of Supply • No Tax', badge: '0%' },
  { id: 'gst_extra', title: '2. GST Extra (+{r}%)', sub: 'Rate + GST added on top', badge: '+{r}%' },
  { id: 'including_gst', title: '3. Including GST ({r}%)', sub: 'Amounts already include GST', badge: 'Incl.' },
];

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
    companyName, setCompanyName,
    gstNumber, setGstNumber, hallObj, hallOnlyBill, hallGstAllowed,
    hallDiscount, setHallDiscount, hallAdvance, setHallAdvance, hallPayMethod, setHallPayMethod,
    hallQuote, hallGstMode, setHallGstMode, hallEffectiveGstMode: gstMode, hallTarget, setHallTarget, hallTargetOn,
    setHallTargetOn, hallDiscountOn, setHallDiscountOn, hallNc, setHallNc, hallUtr, setHallUtr, gstInvoiceCategory,
    setGstInvoiceCategory, commEmail, setCommEmail, commSms, setCommSms, discountReason, setDiscountReason,
    customAddonSingleTotal, customExtraRowsTotal, hallSplitOn, setHallSplitOn, hallSplits, setHallSplits, hallAdvanceValue,
  } = model;
  const setSplit = (id: string, patch: Record<string, string>) =>
    setHallSplits((prev: any[]) => prev.map(r => (r.id === id ? { ...r, ...patch } : r)));

  return (
    <div className="space-y-4" data-testid="hall-only-form">
      {/* Same top section as a room booking: dates from-to, booking source, event & hall. No rooms. */}
      <BookingAndRoomDetails model={model} />

      {/* Same sections as a room booking */}
      <CheckInStayDates model={model} />
      <CheckInGuestDetails model={model} />
      <CheckInAdditionalGuests
        model={{ ...model, customAddonTotal: (Number(customAddonSingleTotal) || 0) + (Number(customExtraRowsTotal) || 0), earlyCheckInCharge: 0 }}
      />
      <CheckInTravelAgent model={model} />

      <section className={card} data-testid="hall-pricing">
        <div>
          <h3 className={heading}>Pricing review, payment &amp; confirmation</h3>
          <p className="text-xs text-slate-500">Hall bill, discount, GST, guest-pays amount and payment</p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div className="border border-[#DCE3EC] rounded-xl p-3 flex items-center justify-between gap-3">
              <div className="text-xs">
                <div className="font-bold text-[#263449]">NC (No Charge / Complimentary)</div>
                <div className="text-slate-500">Makes the hall bill ₹0. No invoice is made.</div>
              </div>
              <button
                type="button"
                onClick={() => setHallNc(!hallNc)}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold border cursor-pointer ${hallNc ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-[#263449] border-[#DCE3EC]'}`}
                data-field="hallNc"
              >
                {hallNc ? 'NC ON' : 'NC (₹0)'}
              </button>
            </div>
            <div className="bg-[#F4F6F9] rounded-xl p-3 space-y-1.5" data-testid="hall-only-bill">
              <div className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">Price breakdown{gstMode === 'including_gst' && hallQuote.rate > 0 ? ' (pre-tax)' : ''}</div>
              <Line k="Hall rent" v={inr(hallOnlyBill.hallRent)} />
              {hallOnlyBill.foodAmount > 0 && <Line k="Food" v={inr(hallOnlyBill.foodAmount)} />}
              {(hallQuote.extraCharges || []).map((x: any, i: number) => (
                <Line key={i} k={x.description} v={inr(x.amount)} />
              ))}
              {hallOnlyBill.discount > 0 && <Line k={hallNc ? 'NC discount' : 'Discount'} v={`− ${inr(hallOnlyBill.discount)}`} />}
              {hallOnlyBill.gstRate > 0 && <Line k={`GST ${hallOnlyBill.gstRate}% (CGST ${inr(hallOnlyBill.cgst)} + SGST ${inr(hallOnlyBill.sgst)})`} v={inr(hallOnlyBill.gstAmount)} />}
              <Line k="Total" v={inr(hallOnlyBill.total)} bold />
              <Line k="Advance received" v={inr(hallAdvanceValue)} />
              <Line k="Balance after advance" v={inr(Math.max(0, hallOnlyBill.total - hallAdvanceValue))} />
            </div>
            {!hallNc && (
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer">
                  <input type="checkbox" checked={hallDiscountOn} onChange={e => { setHallDiscountOn(e.target.checked); if (e.target.checked) setHallTargetOn(false); }} data-field="hallDiscountOn" />
                  Apply Discount
                </label>
                {hallDiscountOn && (
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Discount ₹">
                      <input className={input} type="number" min={0} value={hallDiscount} onChange={e => setHallDiscount(e.target.value)} placeholder="0" data-field="hallDiscount" />
                    </Field>
                    <Field label="Reason">
                      <input className={input} value={discountReason || ''} onChange={e => setDiscountReason(e.target.value)} placeholder="Optional" />
                    </Field>
                  </div>
                )}
                <label className="flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer">
                  <input type="checkbox" checked={hallTargetOn} onChange={e => { setHallTargetOn(e.target.checked); if (e.target.checked) setHallDiscountOn(false); }} data-field="hallTargetOn" />
                  Negotiated Final Settlement
                </label>
                {hallTargetOn && (
                  <Field label="Guest pays (final ₹, GST included)">
                    <input className={input} type="number" min={0} value={hallTarget} onChange={e => setHallTarget(e.target.value)} placeholder="e.g. 20000" data-field="hallTarget" />
                  </Field>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            {hallGstAllowed && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">GST billing mode *</div>
                {GST_MODES.map(m => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setHallGstMode(m.id)}
                    className={`w-full text-left px-3 py-2 rounded-xl border text-xs cursor-pointer flex items-center justify-between gap-2 ${
                      hallGstMode === m.id ? 'border-emerald-500 bg-emerald-50' : 'border-[#DCE3EC] bg-white'
                    }`}
                    data-gst-mode={m.id}
                  >
                    <span>
                      <span className="font-bold text-[#263449] block">{m.title.replace('{r}', String(hallObj?.gstRate ?? 18))}</span>
                      <span className="text-slate-500">{m.sub}</span>
                    </span>
                    <span className="font-mono font-bold">{m.badge.replace('{r}', String(hallObj?.gstRate ?? 18))}</span>
                  </button>
                ))}
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">GST invoice type</span>
              <div className="flex rounded-lg border border-[#DCE3EC] overflow-hidden">
                {(['B2C', 'B2B'] as const).map(c => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setGstInvoiceCategory(c)}
                    className={`px-3 py-1 text-xs font-bold cursor-pointer ${gstInvoiceCategory === c ? 'bg-[#F6E9C8] text-[#8B691E]' : 'bg-white text-[#263449]'}`}
                    data-invoice-type={c}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            {gstInvoiceCategory === 'B2B' && (
              <div className="grid grid-cols-2 gap-3">
                <Field label="Company name">
                  <input className={input} value={companyName} onChange={e => setCompanyName(e.target.value)} placeholder="Printed on the invoice" />
                </Field>
                <Field label="Company GSTIN *">
                  <input className={`${input} font-mono`} value={gstNumber} onChange={e => setGstNumber(e.target.value.toUpperCase())} placeholder="22AAAAA0000A1Z5" data-field="hallGstin" />
                </Field>
              </div>
            )}
            {!hallNc && (
              <>
                <label className="flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer">
                  <input type="checkbox" checked={!!hallSplitOn} onChange={e => setHallSplitOn(e.target.checked)} data-field="hallSplitOn" />
                  Enable Hybrid / Split Payment
                </label>
                {hallSplitOn ? (
                  <div className="space-y-2 border border-[#DCE3EC] rounded-xl p-3" data-testid="hall-split">
                    {hallSplits.map((r: any, i: number) => (
                      <div key={r.id} className="grid grid-cols-[1fr_1fr_1.3fr_auto] gap-2 items-center">
                        <select className={input} value={r.method} onChange={e => setSplit(r.id, { method: e.target.value })} data-split-method={i}>
                          {PAY_METHODS.map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                        <input className={input} type="number" min={0} value={r.amount} onChange={e => setSplit(r.id, { amount: e.target.value })} placeholder="₹ Amount" data-split-amount={i} />
                        <input className={input} value={r.ref} onChange={e => setSplit(r.id, { ref: e.target.value })} placeholder="UTR / Ref (optional)" data-split-ref={i} />
                        <button
                          type="button"
                          onClick={() => setHallSplits((prev: any[]) => prev.filter(x => x.id !== r.id))}
                          className="px-2 py-1.5 rounded-lg border border-[#DCE3EC] text-xs text-rose-600 cursor-pointer"
                          title="Remove"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setHallSplits((prev: any[]) => [...prev, { id: `hs-${Date.now()}`, method: 'UPI', amount: '', ref: '' }])}
                        className="px-3 py-1.5 rounded-lg border border-[color:var(--ds-accent,#C49A3A)] bg-[#FDF8ED] text-[11px] font-bold text-[#8B691E] cursor-pointer"
                      >
                        + Add payment mode
                      </button>
                      <span className="text-xs font-bold text-[#263449]">
                        Split total {inr(hallAdvanceValue)} · Due {inr(Math.max(0, hallOnlyBill.total - hallAdvanceValue))}
                      </span>
                    </div>
                    {hallAdvanceValue > hallOnlyBill.total + 0.001 && (
                      <div className="text-[11px] font-bold text-rose-600">Split total is more than the bill ({inr(hallOnlyBill.total)}).</div>
                    )}
                  </div>
                ) : (
                  <>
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
                    <div className="grid grid-cols-2 gap-3 items-end">
                      <Field label="Advance received ₹">
                        <input className={input} type="number" min={0} value={hallAdvance} onChange={e => setHallAdvance(e.target.value)} placeholder="0" data-field="hallAdvance" />
                      </Field>
                      <button
                        type="button"
                        onClick={() => setHallAdvance(String(hallOnlyBill.total))}
                        className="px-3 py-2 rounded-xl border border-[color:var(--ds-accent,#C49A3A)] bg-[#FDF8ED] text-[11px] font-bold text-[#8B691E] cursor-pointer"
                      >
                        Fill Full ({inr(hallOnlyBill.total)})
                      </button>
                    </div>
                    <Field label="Payment remark / UTR (optional)">
                      <input className={input} value={hallUtr} onChange={e => setHallUtr(e.target.value)} placeholder="Transaction ID / UTR / Notes" data-field="hallUtr" />
                    </Field>
                  </>
                )}
              </>
            )}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold tracking-wide text-slate-500 uppercase">Communication preferences</div>
              <label className="flex items-center gap-2 text-xs text-[#263449] cursor-pointer">
                <input type="checkbox" checked={!!commEmail} onChange={e => setCommEmail(e.target.checked)} /> Email confirmation to guest
              </label>
              <label className="flex items-center gap-2 text-xs text-[#263449] cursor-pointer">
                <input type="checkbox" checked={!!commSms} onChange={e => setCommSms(e.target.checked)} /> SMS / WhatsApp confirmation
              </label>
            </div>
          </div>
        </div>
        <button
          type="submit"
          className="w-full py-3 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          data-testid="hall-only-save"
        >
          <FileCheck className="w-4 h-4 text-white" /> Confirm Hall Booking · {inr(hallOnlyBill.total)}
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
