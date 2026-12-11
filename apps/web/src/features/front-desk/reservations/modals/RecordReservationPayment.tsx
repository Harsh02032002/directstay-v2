import React from 'react';
import { PaymentMethod } from '@directstay/shared/types/pms';
import { X, CreditCard } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function RecordReservationPayment({ model }: { model: ScreenModel }) {
  const {
    paymentModalTarget, setPaymentModalTarget, handleConfirmRecordPayment, isPayHybrid, setIsPayHybrid,
    payCollectAmount, setPayCollectAmount, payCollectMethod, setPayCollectMethod, payCollectRef,
    setPayCollectRef, paySplit1Mode, setPaySplit1Mode, paySplit1Amt, setPaySplit1Amt, paySplit2Mode,
    setPaySplit2Mode, paySplit2Amt, setPaySplit2Amt, paySplit2Ref, setPaySplit2Ref, payCollectNotes,
    setPayCollectNotes,
  } = model;

  return (
    <>
      {paymentModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl border border-[color:var(--ds-accent,#C49A3A)]/40 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="bg-[#1E1610] text-[#FBF4E0] px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-serif font-bold flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                  Record Payment • {paymentModalTarget.booking.guestName}
                </h3>
                <p className="text-[11px] text-[#FBF4E0]/75 font-mono">
                  #{paymentModalTarget.booking.id} • {paymentModalTarget.displayRoomsLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentModalTarget(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRecordPayment} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase">Total Folio</span>
                  <strong className="text-sm text-slate-900">
                    ₹{paymentModalTarget.financials.totalPayable.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-700 block uppercase">Received</span>
                  <strong className="text-sm text-emerald-700">
                    ₹{paymentModalTarget.financials.receivedAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-rose-700 block uppercase">Pending Due</span>
                  <strong className="text-sm text-rose-600">
                    ₹{paymentModalTarget.financials.pendingAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <label className="flex items-center gap-2 font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPayHybrid}
                  onChange={e => setIsPayHybrid(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span>Split / Hybrid Payment (2 Payment Modes)</span>
              </label>

              {!isPayHybrid ? (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Amount Received (₹) *</label>
                    <input
                      type="number"
                      min="1"
                      step="0.01"
                      required
                      value={payCollectAmount}
                      onChange={e => setPayCollectAmount(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-emerald-800"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-slate-700 block">Payment Mode *</label>
                    <select
                      value={payCollectMethod}
                      onChange={e => setPayCollectMethod(e.target.value as PaymentMethod)}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold bg-white"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI (Manual Verification)</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer / NEFT</option>
                    </select>
                  </div>
                  <div className="col-span-2 space-y-1">
                    <label className="font-bold text-slate-700 block">UTR / Reference No. (Optional)</label>
                    <input
                      type="text"
                      value={payCollectRef}
                      onChange={e => setPayCollectRef(e.target.value)}
                      placeholder="UPI UTR / Card Slip / Bank Reference"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={paySplit1Mode}
                      onChange={e => setPaySplit1Mode(e.target.value as PaymentMethod)}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold bg-white"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paySplit1Amt}
                      onChange={e => setPaySplit1Amt(Number(e.target.value) || 0)}
                      placeholder="Amount 1"
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={paySplit2Mode}
                      onChange={e => setPaySplit2Mode(e.target.value as PaymentMethod)}
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-bold bg-white"
                    >
                      <option value="UPI">UPI</option>
                      <option value="Cash">Cash</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={paySplit2Amt}
                      onChange={e => setPaySplit2Amt(Number(e.target.value) || 0)}
                      placeholder="Amount 2"
                      className="px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono font-bold bg-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={paySplit2Ref}
                    onChange={e => setPaySplit2Ref(e.target.value)}
                    placeholder="UTR / Reference for Split 2"
                    className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg font-mono bg-white"
                  />
                </div>
              )}

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Receipt Remarks</label>
                <input
                  type="text"
                  value={payCollectNotes}
                  onChange={e => setPayCollectNotes(e.target.value)}
                  placeholder="e.g. Advance top-up / Part settlement"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setPaymentModalTarget(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Save Payment Receipt
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
