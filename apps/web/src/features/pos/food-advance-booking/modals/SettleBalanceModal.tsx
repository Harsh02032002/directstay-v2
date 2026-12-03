import React from 'react';
import { FoodAdvanceBooking } from '@directstay/shared/types/pms';
import { Trash2, X } from 'lucide-react';
import { PAYMENT_MODES, SplitRowDraft } from '../utils/helpers';

interface SettleBalanceModalProps {
  settlingItem: FoodAdvanceBooking | null;
  setSettlingItem: (v: FoodAdvanceBooking | null) => void;
  handleConfirmSettleBalance: (e: React.FormEvent) => void;
  settleSplitRows: SplitRowDraft[];
  setSettleSplitRows: React.Dispatch<React.SetStateAction<SplitRowDraft[]>>;
  addSplitRow: (setter: React.Dispatch<React.SetStateAction<SplitRowDraft[]>>, defaultMethod?: SplitRowDraft['method'], defaultAmt?: string) => void;
}

export function SettleBalanceModal({
  settlingItem, setSettlingItem, handleConfirmSettleBalance, settleSplitRows, setSettleSplitRows, addSplitRow,
}: SettleBalanceModalProps) {
  if (!settlingItem) return null;
  return (
    <>
      {settlingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl w-full max-w-lg overflow-hidden">
            <div className="bg-emerald-900 text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono uppercase text-emerald-200 block">
                  {settlingItem.bookingNumber} • Balance Due: ₹{Number(settlingItem.balanceAmount || 0).toLocaleString('en-IN')}
                </span>
                <h3 className="font-serif font-bold text-base">Settle Balance — {settlingItem.guestOrGroupName}</h3>
              </div>
              <button type="button" onClick={() => setSettlingItem(null)} className="text-emerald-200 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSettleBalance} className="p-5 space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700">Settlement Payment Splits</span>
                <button
                  type="button"
                  onClick={() => addSplitRow(setSettleSplitRows, 'UPI', '')}
                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold text-[10.5px] cursor-pointer"
                >
                  + Add Mode
                </button>
              </div>

              <div className="space-y-2">
                {settleSplitRows.map((row) => (
                  <div key={row.id} className="grid grid-cols-12 gap-2 items-center">
                    <select
                      value={row.method}
                      onChange={(e) =>
                        setSettleSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, method: e.target.value as any } : r))
                        )
                      }
                      className="col-span-3 px-2 py-1.5 rounded-xl border border-slate-200 bg-white font-bold"
                    >
                      {PAYMENT_MODES.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      step={0.01}
                      value={row.amount}
                      onChange={(e) =>
                        setSettleSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, amount: e.target.value } : r))
                        )
                      }
                      placeholder="₹ Amount"
                      className="col-span-4 px-2 py-1.5 rounded-xl border border-slate-200 font-mono font-bold"
                    />
                    <input
                      type="text"
                      value={row.reference}
                      onChange={(e) =>
                        setSettleSplitRows((prev) =>
                          prev.map((r) => (r.id === row.id ? { ...r, reference: e.target.value } : r))
                        )
                      }
                      placeholder="UTR / Ref"
                      className="col-span-4 px-2 py-1.5 rounded-xl border border-slate-200"
                    />
                    <div className="col-span-1 flex justify-end">
                      {settleSplitRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSettleSplitRows((prev) => prev.filter((r) => r.id !== row.id))}
                          className="text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSettlingItem(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                >
                  Confirm Settlement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
