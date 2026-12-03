import React from 'react';
import type { ScreenModel } from '../types';

export default function PaymentIssue({ model }: { model: ScreenModel }) {
  const {
    paymentIssueBooking, setPaymentIssueBooking, handleMarkPaymentFailed, paymentFailureReasonInput,
    setPaymentFailureReasonInput,
  } = model;

  return (
    <>
      {paymentIssueBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-amber-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="bg-amber-600 text-white px-5 py-4 flex justify-between items-center">
              <div>
                <h3 className="text-base font-bold">Log Payment Failure</h3>
                <p className="text-[11px] text-amber-100 font-mono">
                  {paymentIssueBooking.id} • {paymentIssueBooking.guestName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentIssueBooking(null)}
                className="text-white/80 hover:text-white text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleMarkPaymentFailed} className="p-5 space-y-4 text-xs">
              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Payment Failure Reason *</label>
                <input
                  type="text"
                  required
                  value={paymentFailureReasonInput}
                  onChange={e => setPaymentFailureReasonInput(e.target.value)}
                  placeholder="e.g. UPI Timeout / Bank Server Down / Card Declined"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentIssueBooking(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold cursor-pointer"
                >
                  Mark Payment Failed
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
