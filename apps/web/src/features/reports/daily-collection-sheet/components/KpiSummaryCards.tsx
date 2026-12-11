import React from 'react';
import { Building2, Wallet, CreditCard, Utensils, DollarSign, TrendingUp } from 'lucide-react';

interface KpiSummaryCardsProps {
  totals: any;
  reportRows: any[];
  totalCashCollected: number;
  openingBalance: number;
  finalClosingBalance: number;
}

export function KpiSummaryCards({
  totals, reportRows, totalCashCollected, openingBalance, finalClosingBalance,
}: KpiSummaryCardsProps) {
  return (
    <>
      {/* -------------------- EXECUTIVE KPI SUMMARY CARDS (100% LIGHT LUXURY — NO PRINT) -------------------- */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 no-print">
        {/* Card 1: Room Tariff */}
        <div className="bg-white p-4 rounded-2xl border border-[#E6DFCE] shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] to-[color:var(--ds-accent,#C49A3A)]" />
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono uppercase font-extrabold tracking-wider text-slate-500">Room Tariff</span>
            <span className="p-1.5 rounded-lg bg-[#FDF6E3] text-[#B5822D]">
              <Building2 className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-[#1F2937] mt-2">
            ₹{totals.roomTariff.toLocaleString('en-IN')}
          </div>
          <div className="text-[10.5px] text-slate-500 font-medium mt-1">
            {reportRows.length} {reportRows.length === 1 ? 'Stay' : 'Stays'} Logged
          </div>
        </div>

        {/* Card 2: Cash Inflow */}
        <div className="bg-gradient-to-b from-[#F4FBF7] to-white p-4 rounded-2xl border border-emerald-200/90 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-emerald-400 to-emerald-600" />
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono uppercase font-extrabold tracking-wider text-emerald-800">Cash Inflow</span>
            <span className="p-1.5 rounded-lg bg-emerald-100/80 text-emerald-700">
              <Wallet className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-emerald-700 mt-2">
            ₹{totalCashCollected.toLocaleString('en-IN')}
          </div>
          <div className="text-[10.5px] text-emerald-700/80 font-medium mt-1">
            Physical Cash Collected
          </div>
        </div>

        {/* Card 3: Online & UPI */}
        <div className="bg-gradient-to-b from-[#F3F8FF] to-white p-4 rounded-2xl border border-sky-200/90 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-sky-400 to-blue-600" />
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono uppercase font-extrabold tracking-wider text-sky-900">UPI / ICICI Bank</span>
            <span className="p-1.5 rounded-lg bg-sky-100/80 text-sky-700">
              <CreditCard className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-sky-700 mt-2">
            ₹{(totals.upi + totals.icici).toLocaleString('en-IN')}
          </div>
          <div className="text-[10.5px] text-sky-700/80 font-medium mt-1">
            Digital Settlements
          </div>
        </div>

        {/* Card 4: Kitchen Food */}
        <div className="bg-gradient-to-b from-[#FFFBF2] to-white p-4 rounded-2xl border border-amber-200/90 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-amber-400 to-orange-500" />
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono uppercase font-extrabold tracking-wider text-amber-900">Kitchen Food</span>
            <span className="p-1.5 rounded-lg bg-amber-100/80 text-amber-700">
              <Utensils className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-amber-800 mt-2">
            ₹{totals.totalFoodAmt.toLocaleString('en-IN')}
          </div>
          <div className="text-[10.5px] text-amber-800/80 font-medium mt-1">
            F&amp;B Total Revenue
          </div>
        </div>

        {/* Card 5: Opening Counter */}
        <div className="bg-gradient-to-b from-[#F8FAFC] to-white p-4 rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-slate-300 to-slate-500" />
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono uppercase font-extrabold tracking-wider text-slate-600">Opening Balance</span>
            <span className="p-1.5 rounded-lg bg-slate-100 text-slate-600">
              <DollarSign className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-slate-800 mt-2">
            ₹{openingBalance.toLocaleString('en-IN')}
          </div>
          <div className="text-[10.5px] text-slate-500 font-medium mt-1">
            Drawer Start Balance
          </div>
        </div>

        {/* Card 6: Closing Cash (Luminous Champagne Gold — Zero Dark BG!) */}
        <div className="bg-gradient-to-br from-[#FFFDF7] via-[#FDF5DF] to-[#F7E6B7] p-4 rounded-2xl border-2 border-[#D4A745]/70 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-1 bg-gradient-to-r from-[color:var(--ds-accent,#C49A3A)] via-[#E5BE67] to-[#A87D24]" />
          <div className="flex justify-between items-center">
            <span className="text-[10px] font-mono uppercase font-extrabold tracking-wider text-[#7A5915]">Closing Vault</span>
            <span className="p-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)]/15 text-[color:var(--ds-accent-dark,#8B691E)]">
              <TrendingUp className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="text-lg sm:text-xl font-black font-mono tabular-nums text-[#6E4D0E] mt-2">
            ₹{finalClosingBalance.toLocaleString('en-IN')}
          </div>
          <div className="text-[10.5px] text-[color:var(--ds-accent-dark,#8B691E)] font-semibold mt-1">
            Net In-Hand Balance
          </div>
        </div>
      </div>
    </>
  );
}
