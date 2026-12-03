import React from 'react';
import { CheckCircle2, Crown, DollarSign } from 'lucide-react';
import { useHotelOwnerView } from '../context';

export const Part1Section: React.FC = () => {
  const {
    activeSubTab,
    onSelectSubTab,
    hotel,
    onNavigateToProfile,
    toastMsg,
    setToastMsg,
    ownerFinanceNote,
    pendingApprovalExpenses,
    subTabs,
  } = useHotelOwnerView();
  return (
    <>
{/* Executive Owner Header Banner */}
<div className="bg-gradient-to-r from-luxury-brown-900 via-luxury-brown-950 to-[#140D09] text-white rounded-2xl p-4 sm:p-6 md:p-7 border border-luxury-gold-500/25 shadow-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-6 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-72 h-72 bg-luxury-gold-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="space-y-2 relative z-10 min-w-0">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-luxury-gold-500/15 border border-luxury-gold-500/30 text-luxury-gold-300 text-[10px] font-mono uppercase tracking-[0.2em] font-bold">
            <Crown className="w-3.5 h-3.5 text-luxury-gold-400 shrink-0" /> Hotel Owner Executive Portal
          </div>
          <h1 className="text-lg sm:text-2xl md:text-3xl font-serif font-bold text-[#263449] leading-snug">
            {hotel?.name || 'GRAND PAVILION'} — Ownership & Financial Console
          </h1>
          <p className="text-xs text-luxury-brown-200 max-w-2xl leading-relaxed">
            Proprietor: <strong className="text-luxury-gold-300">{hotel?.ownerName || 'Property Owner'}</strong> • GSTIN:{' '}
            <span className="font-mono text-white">{hotel?.gstNumber || 'N/A'}</span> • Subscription:{' '}
            <span className="text-emerald-400 font-semibold">{hotel?.subscriptionPlan || 'Yearly'} ({hotel?.subscriptionStatus || 'Active'})</span>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex flex-wrap items-center gap-2 sm:gap-3 relative z-10 shrink-0 w-full lg:w-auto">
          <button
            type="button"
            onClick={() => onSelectSubTab('financials')}
            className="px-3 sm:px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-sans font-bold text-[11px] sm:text-xs rounded-xl transition-all flex items-center justify-center gap-1.5 sm:gap-2 cursor-pointer shadow-xs"
          >
            <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span>Approve Expenses ({pendingApprovalExpenses.length})</span>
          </button>
          <button
            type="button"
            onClick={onNavigateToProfile}
            className="px-3 sm:px-4 py-2.5 bg-white/10 hover:bg-white/15 border border-luxury-gold-500/30 text-luxury-gold-300 font-mono text-[11px] sm:text-xs rounded-xl transition-all cursor-pointer flex items-center justify-center"
          >
            Owner Security Settings
          </button>
        </div>
      </div>
{/* Sub-Navigation Pills */}
<div className="bg-white border border-luxury-brown-100 rounded-2xl p-1.5 shadow-2xs grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 no-print">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const isActive = activeSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => onSelectSubTab(t.id)}
              className={`px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-sans font-bold flex items-center justify-center sm:justify-start gap-1.5 sm:gap-2 min-w-0 truncate transition-all cursor-pointer ${
                isActive
                  ? 'bg-luxury-brown-900 text-white shadow-xs'
                  : 'text-luxury-brown-600 bg-slate-50 sm:bg-transparent hover:bg-luxury-beige-50 hover:text-luxury-brown-950'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-luxury-gold-400' : 'text-luxury-brown-400'}`} />
              <span className="truncate">{t.label}</span>
              {t.badge !== null && t.badge !== undefined && (
                <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-bold shrink-0 ${
                  isActive ? 'bg-luxury-gold-500 text-luxury-brown-950' : 'bg-luxury-beige-100 text-luxury-brown-700'
                }`}>
                  {t.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
{ownerFinanceNote && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {ownerFinanceNote} Local financial totals are not shown.
        </div>
      )}
{/* Toast Message */}
{toastMsg && (
        <div className="bg-emerald-950 text-emerald-200 border border-emerald-700 rounded-2xl px-5 py-3 text-xs font-mono font-bold flex items-center justify-between shadow-md">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            {toastMsg}
          </span>
          <button type="button" onClick={() => setToastMsg(null)} className="text-emerald-400 hover:text-white cursor-pointer">
            ✕
          </button>
        </div>
      )}
{/* 1. EXECUTIVE DASHBOARD */}
    </>
  );
};
