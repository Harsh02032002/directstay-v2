import React from 'react';
import { Wallet, ArrowRight } from 'lucide-react';

interface CounterReconciliationBoxProps {
  openingBalance: number;
  totalCashCollected: number;
  closingCounterSubtotal: number;
  totalExpenseAmt: number;
  ownerName: string;
  ownerHandover: number;
  finalClosingBalance: number;
  customNote: string;
  activeExpenseNote: string;
}

export function CounterReconciliationBox({
  openingBalance, totalCashCollected, closingCounterSubtotal, totalExpenseAmt,
  ownerName, ownerHandover, finalClosingBalance, customNote, activeExpenseNote,
}: CounterReconciliationBoxProps) {
  return (
    <>
        {/* -------------------- BOTTOM COUNTER RECONCILIATION & NOTE SECTION -------------------- */}
        <div className="pt-2 grid grid-cols-1 md:grid-cols-2 gap-4 items-start text-[#1F2937]">
          {/* Left Box: Counter Cash Drawer Reconciliation */}
          <div className="border border-[#E5D2A6] rounded-2xl bg-white shadow-2xs overflow-hidden">
            <div className="bg-gradient-to-r from-[#FBF5E6] to-[#F5E7C3] px-4 py-3 text-[#263449] border-b border-[#E5D2A6] font-serif font-extrabold text-xs uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#B5822D]" />
                Counter Cash Drawer Reconciliation
              </span>
              <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-white/80 border border-[#DFC07A] text-[color:var(--ds-accent-dark,#8B691E)]">
                Daily Vault Audit
              </span>
            </div>
            <table className="w-full text-xs font-mono font-medium border-collapse tabular-nums">
              <tbody className="divide-y divide-[#F0E8D6]">
                <tr className="bg-[#FFFBF2] hover:bg-[#FDF6E3]/60">
                  <td className="p-3 font-extrabold uppercase text-rose-700">
                    Opening Cash Balance
                    <span className="ml-2 inline-flex items-center gap-1 text-[10px] font-bold italic text-rose-600 normal-case">
                      <ArrowRight className="w-3 h-3 inline text-sky-600" /> Carried forward from last date
                    </span>
                  </td>
                  <td className="p-3 text-right font-black text-rose-700">₹{openingBalance.toLocaleString('en-IN')}</td>
                </tr>
                <tr className="hover:bg-[#FDFBF7]">
                  <td className="p-3 font-bold uppercase text-emerald-800">
                    Cash Collection Today (+)
                    <span className="ml-2 text-[10px] font-medium text-slate-500 normal-case">
                      (*** Opening Bal Col 5 = Carried forward)
                    </span>
                  </td>
                  <td className="p-3 text-right font-black text-emerald-700">₹{totalCashCollected.toLocaleString('en-IN')}</td>
                </tr>
                <tr className="bg-[#FBF6E9] font-black text-[#1F2937]">
                  <td className="p-3 uppercase font-black">Total Cash Available</td>
                  <td className="p-3 text-right font-black">₹{closingCounterSubtotal.toLocaleString('en-IN')}</td>
                </tr>
                <tr className="hover:bg-[#FDFBF7]">
                  <td className="p-3 font-bold uppercase text-rose-800">Less : Expenses (−)</td>
                  <td className="p-3 text-right font-black text-rose-700">
                    {totalExpenseAmt > 0 ? `₹${totalExpenseAmt.toLocaleString('en-IN')}` : '—'}
                  </td>
                </tr>
                <tr className="hover:bg-[#FDFBF7]">
                  <td className="p-3 font-bold uppercase text-slate-700">Less : Taken by Owner ({ownerName.toUpperCase()}) (−)</td>
                  <td className="p-3 text-right font-black text-[#1F2937]">
                    {ownerHandover > 0 ? `₹${ownerHandover.toLocaleString('en-IN')}` : '—'}
                  </td>
                </tr>
                <tr className="bg-gradient-to-r from-emerald-50 to-[#ECFDF5] border-t-2 border-emerald-300 text-emerald-950 font-black text-sm">
                  <td className="p-3.5 uppercase tracking-wide">Closing Cash Balance</td>
                  <td className="p-3.5 text-right font-mono font-black text-emerald-800 text-base">
                    ₹{finalClosingBalance.toLocaleString('en-IN')}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Right Box: Expense Breakdown Note & Authorization */}
          <div className="border border-[#E5D2A6] rounded-2xl bg-gradient-to-b from-[#FFFDF9] to-[#FBF6EA]/70 p-4 space-y-3.5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-[#E5D2A6] pb-2.5">
              <span className="text-xs font-serif font-extrabold uppercase text-[#263449] tracking-wider">
                NOTE — Daily Cash &amp; Settlement Memo
              </span>
              <span className="px-2.5 py-0.5 bg-emerald-50 text-emerald-800 text-[10px] font-mono font-bold rounded-full border border-emerald-300">
                ✓ Audit Verified
              </span>
            </div>

            <div className="p-3.5 bg-white rounded-xl border border-[#E6D8B8] min-h-[72px] flex items-center shadow-2xs">
              <p className="text-xs font-mono font-bold text-[#263449] uppercase leading-relaxed">
                {customNote || (ownerHandover > 0 ? `${ownerHandover.toLocaleString('en-IN')} - CASH TAKEN BY ${ownerName.toUpperCase()}` : activeExpenseNote)}
              </p>
            </div>

            <div className="pt-4 text-[11px] text-slate-600 font-mono grid grid-cols-2 gap-4 border-t border-[#E6D8B8]">
              <div className="border-t-2 border-dashed border-[#D8C18B] pt-1.5 text-center">
                <span className="font-bold text-[#263449] block">Duty Manager</span>
                <span className="text-[10px] text-slate-500">Signature &amp; Clearance</span>
              </div>
              <div className="border-t-2 border-dashed border-[#D8C18B] pt-1.5 text-center">
                <span className="font-bold text-[#263449] block">Receptionist / Cashier</span>
                <span className="text-[10px] text-slate-500">Drawer Reconciliation</span>
              </div>
            </div>
          </div>
        </div>
    </>
  );
}
