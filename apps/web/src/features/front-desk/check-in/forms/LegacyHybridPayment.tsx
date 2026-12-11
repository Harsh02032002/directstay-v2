import React from 'react';
import type { ScreenModel } from '../types';

export default function LegacyHybridPayment({ model }: { model: ScreenModel }) {
  const {
    isHybridCheckInPay, setCheckInSplitRows, checkInSplitRows, effectiveDeskReceivedNow, balanceAmount,
  } = model;

  return (
    <>
              {isHybridCheckInPay && (
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[color:var(--ds-accent,#C49A3A)]/50 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-serif font-bold text-luxury-brown-950 block">
                        ⇄ Hybrid / Split Payment Breakdown
                      </span>
                      <span className="text-[11px] text-slate-600">
                        Combine Cash, UPI, Card, or Bank Transfer. At least 2 methods with ₹ &gt; 0 required.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setCheckInSplitRows((prev) => [
                          ...prev,
                          { id: `chk-split-${Date.now()}`, method: 'Card', amount: 0, reference: '' },
                        ])
                      }
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FFF6DF] border border-[color:var(--ds-accent,#C49A3A)] text-xs font-bold text-luxury-brown-900 cursor-pointer"
                    >
                      + Add Method
                    </button>
                  </div>

                  <div className="space-y-2">
                    {checkInSplitRows.map((sp, idx) => (
                      <div
                        key={sp.id}
                        className="grid grid-cols-1 sm:grid-cols-[150px_150px_1fr_auto] gap-2.5 items-end bg-white p-2.5 rounded-xl border border-luxury-brown-200/80"
                      >
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Method #{idx + 1}</label>
                          <select
                            value={sp.method}
                            onChange={(e) =>
                              setCheckInSplitRows((prev) =>
                                prev.map((r) => (r.id === sp.id ? { ...r, method: e.target.value as any } : r))
                              )
                            }
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white"
                          >
                            <option value="Cash">Cash</option>
                            <option value="UPI">UPI</option>
                            <option value="Card">Card</option>
                            <option value="Bank Transfer">Bank Transfer</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Received ₹</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={sp.amount === '' ? '' : sp.amount}
                            onChange={(e) =>
                              setCheckInSplitRows((prev) =>
                                prev.map((r) =>
                                  r.id === sp.id ? { ...r, amount: e.target.value === '' ? '' : Number(e.target.value) } : r
                                )
                              )
                            }
                            placeholder="0"
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono uppercase text-slate-500 font-bold block">Reference / UTR (Optional)</label>
                          <input
                            type="text"
                            value={sp.reference}
                            onChange={(e) =>
                              setCheckInSplitRows((prev) =>
                                prev.map((r) => (r.id === sp.id ? { ...r, reference: e.target.value } : r))
                              )
                            }
                            placeholder="UTR / Slip / Txn ID"
                            className="w-full px-2.5 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={checkInSplitRows.length <= 2}
                          onClick={() => setCheckInSplitRows((prev) => prev.filter((r) => r.id !== sp.id))}
                          className="px-2.5 py-2 rounded-lg border border-rose-200 text-rose-700 hover:bg-rose-50 disabled:opacity-30 text-xs font-bold cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-luxury-brown-200/70 text-xs font-mono">
                    <span className="text-slate-600">
                      Combined Check-In Payment: <strong className="text-emerald-700">₹{effectiveDeskReceivedNow.toLocaleString('en-IN')}</strong>
                    </span>
                    <span className={balanceAmount > 0 ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}>
                      Remaining Balance Due: ₹{balanceAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              )}
    </>
  );
}
