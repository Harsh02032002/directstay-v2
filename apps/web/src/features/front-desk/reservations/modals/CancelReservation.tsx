import React from 'react';
import type { ScreenModel } from '../types';

export default function CancelReservation({ model }: { model: ScreenModel }) {
  const {
    cancellingBooking, setCancellingBooking, handleConfirmCancelAndRefund, cancelReasonInput,
    setCancelReasonInput, refundAmountInput, setRefundAmountInput, refundModeInput, setRefundModeInput,
    refundRefInput, setRefundRefInput,
  } = model;

  return (
    <>
      {cancellingBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-rose-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="bg-rose-600 text-white px-5 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold">Cancel Booking & Process Refund</h3>
                <p className="text-[11px] text-rose-100 font-mono">
                  {cancellingBooking.id} • {cancellingBooking.guestName} (Room {cancellingBooking.roomNumber})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCancellingBooking(null)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleConfirmCancelAndRefund} className="p-5 space-y-4 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex justify-between items-center">
                <div>
                  <span className="text-slate-500 block">Advance Paid by Guest:</span>
                  <span className="text-base font-extrabold text-slate-800 font-mono">
                    ₹{(cancellingBooking.advanceAmount || 0).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">Original Payment Mode:</span>
                  <span className="font-bold text-slate-700 font-mono">{cancellingBooking.paymentMethod}</span>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Cancellation Reason *</label>
                <input
                  type="text"
                  required
                  value={cancelReasonInput}
                  onChange={e => setCancelReasonInput(e.target.value)}
                  placeholder="e.g. Guest travel plan changed"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Refund Amount (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={refundAmountInput}
                    onChange={e => setRefundAmountInput(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-emerald-700"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Refund Mode</label>
                  <select
                    value={refundModeInput}
                    onChange={e => setRefundModeInput(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold bg-white"
                  >
                    <option value="UPI">UPI</option>
                    <option value="Cash">Cash</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                    <option value="Card">Card Reversal</option>
                  </select>
                </div>
              </div>

              {refundAmountInput > 0 && (
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Refund Transaction / Reference No.</label>
                  <input
                    type="text"
                    value={refundRefInput}
                    onChange={e => setRefundRefInput(e.target.value)}
                    placeholder="UTR / Cash Voucher Reference"
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCancellingBooking(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  {refundAmountInput > 0
                    ? `Confirm Cancel & Refund ₹${refundAmountInput.toLocaleString('en-IN')}`
                    : 'Confirm Cancellation (No Refund)'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
