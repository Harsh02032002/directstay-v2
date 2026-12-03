import React from 'react';
import { PaymentMethod } from '@directstay/shared/types/pms';
import { X, LogOut } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function ReservationCheckout({ model }: { model: ScreenModel }) {
  const {
    checkoutModalTarget, setCheckoutModalTarget, handleConfirmDirectCheckOut, checkoutSettleAmount,
    setCheckoutSettleAmount, checkoutSettleMethod, setCheckoutSettleMethod, checkoutSettleRef,
    setCheckoutSettleRef,
  } = model;

  return (
    <>
      {checkoutModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl border border-teal-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="bg-teal-800 text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold flex items-center gap-2">
                  <LogOut className="w-4 h-4" />
                  Check-Out &amp; Final Settlement
                </h3>
                <p className="text-[11px] text-teal-100 font-mono">
                  #{checkoutModalTarget.booking.id} • {checkoutModalTarget.booking.guestName} ({checkoutModalTarget.displayRoomsLabel})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutModalTarget(null)}
                className="text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmDirectCheckOut} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-3 gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3 text-center font-mono">
                <div>
                  <span className="text-[10px] text-slate-500 block uppercase">Total Bill</span>
                  <strong className="text-sm text-slate-900">
                    ₹{checkoutModalTarget.financials.totalPayable.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-700 block uppercase">Paid</span>
                  <strong className="text-sm text-emerald-700">
                    ₹{checkoutModalTarget.financials.receivedAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <span className="text-[10px] text-rose-700 block uppercase">Balance Due</span>
                  <strong className="text-sm text-rose-600">
                    ₹{checkoutModalTarget.financials.pendingAmount.toLocaleString('en-IN')}
                  </strong>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Collect Balance (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={checkoutSettleAmount}
                    onChange={e => setCheckoutSettleAmount(Number(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono font-bold text-emerald-800"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700 block">Settlement Mode</label>
                  <select
                    value={checkoutSettleMethod}
                    onChange={e => setCheckoutSettleMethod(e.target.value as PaymentMethod)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-xl font-bold bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="UPI">UPI</option>
                    <option value="Card">Card</option>
                    <option value="Bank Transfer">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700 block">Reference / UTR (Optional)</label>
                <input
                  type="text"
                  value={checkoutSettleRef}
                  onChange={e => setCheckoutSettleRef(e.target.value)}
                  placeholder="Settlement Receipt Reference"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl font-mono"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCheckoutModalTarget(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl font-bold text-slate-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold cursor-pointer"
                >
                  Complete Check-Out
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
