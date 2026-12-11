import React from 'react';
import { Trash2, CreditCard, Wallet } from 'lucide-react';
import type { EditCheckoutModel } from '../hooks/useEditCheckout';

export default function CheckoutPayments({ model }: { model: EditCheckoutModel }) {
  const {
    liveCalc, setPaymentRows, editCheckOutDate, paymentRows,
  } = model;

  return (
    <>
          {/* Payment Modes & Hybrid Split Ledger */}
          <div className="p-4 rounded-xl border-2 border-[color:var(--ds-accent,#C49A3A)]/60 bg-[#FDF8ED] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[color:var(--ds-accent,#C49A3A)]/30 pb-2.5">
              <div>
                <h4 className="text-sm font-serif font-bold text-[color:var(--ds-primary,#17120F)] flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-[color:var(--ds-accent-dark,#8B691E)]" /> Payment Modes &amp; Hybrid Split Settlement
                </h4>
                <p className="text-[11px] text-slate-600">
                  Edit Cash / UPI / Card / Bank Transfer rows or add split rows. Report columns update automatically.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {liveCalc.balanceDue > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentRows((prev) => [
                        ...prev,
                        {
                          id: `PAY-CO-${Date.now()}`,
                          date: editCheckOutDate,
                          method: 'UPI',
                          paymentType: 'Settle Balance',
                          amount: liveCalc.balanceDue,
                          notes: 'Balance Settlement',
                        },
                      ])
                    }
                    className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer"
                  >
                    + Settle Due (₹{liveCalc.balanceDue.toLocaleString('en-IN')})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    setPaymentRows((prev) => [
                      ...prev,
                      {
                        id: `PAY-SPLIT-${Date.now()}`,
                        date: editCheckOutDate,
                        method: 'UPI',
                        paymentType: 'Settle Balance',
                        amount: 0,
                        notes: 'Checkout Split Payment',
                      },
                    ])
                  }
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFF6DF] border border-[color:var(--ds-accent,#C49A3A)] text-xs font-bold text-[color:var(--ds-primary,#17120F)] cursor-pointer"
                >
                  + Add Payment / Split Row
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {paymentRows.map((row) => (
                <div
                  key={row.id}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-white p-2.5 rounded-xl border border-luxury-brown-200/80"
                >
                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Date</label>
                    <input
                      type="date"
                      value={row.date}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) =>
                        setPaymentRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, date: e.target.value } : r))
                        )
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono bg-white"
                    />
                  </div>

                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Stage</label>
                    <select
                      value={row.paymentType}
                      onChange={(e) =>
                        setPaymentRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, paymentType: e.target.value as any } : r))
                        )
                      }
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-semibold bg-white"
                    >
                      <option value="Advance Deposit">Advance Deposit</option>
                      <option value="Settle Balance">Checkout / Stay Settlement</option>
                      <option value="Room Service">Room Service</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Mode</label>
                    <select
                      value={row.method}
                      onChange={(e) =>
                        setPaymentRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, method: e.target.value as any } : r))
                        )
                      }
                      className="w-full px-2 py-1.5 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg text-xs font-bold bg-white"
                    >
                      <option value="Cash">Cash</option>
                      <option value="UPI">UPI</option>
                      <option value="Card">Card</option>
                      <option value="Bank Transfer">Bank Transfer</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Amount ₹</label>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={row.amount}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) =>
                        setPaymentRows((prev) =>
                          prev.map((r) =>
                            r.id === row.id
                              ? { ...r, amount: e.target.value === '' ? '' : Number(e.target.value) }
                              : r
                          )
                        )
                      }
                      placeholder="0"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono font-bold bg-white"
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-1">
                    <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Ref / Note</label>
                    <input
                      type="text"
                      value={row.notes}
                      onChange={(e) =>
                        setPaymentRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, notes: e.target.value } : r))
                        )
                      }
                      placeholder="UTR / Note"
                      className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono bg-white"
                    />
                  </div>

                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setPaymentRows((prev) => prev.filter((r) => r.id !== row.id))}
                      className="p-2 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      title="Delete payment row"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Live Mode Breakdown */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[color:var(--ds-accent,#C49A3A)]/30 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-3">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold inline-flex items-center gap-1">
                  <Wallet className="w-3.5 h-3.5" /> Cash: ₹{liveCalc.cashTotal.toLocaleString('en-IN')}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 font-bold">
                  UPI: ₹{liveCalc.upiTotal.toLocaleString('en-IN')}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-800 font-bold">
                  Card / Bank: ₹{liveCalc.cardBankTotal.toLocaleString('en-IN')}
                </span>
              </div>
              <span className="font-bold text-slate-700">
                {liveCalc.nights} Night{liveCalc.nights === 1 ? '' : 's'}
              </span>
            </div>
          </div>
    </>
  );
}
