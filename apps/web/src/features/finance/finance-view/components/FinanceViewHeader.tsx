import React from 'react';
import { Landmark, Plus, RefreshCw, Calendar } from 'lucide-react';
import { useFinanceView } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const FinanceViewHeader: React.FC = () => {
  const {
    activeSubTab,
    changeSubTab,
    setRefTodayDate,
    dateFilterPreset,
    setDateFilterPreset,
    customStartDate,
    setCustomStartDate,
    customEndDate,
    setCustomEndDate,
    computedRangeStart,
    computedRangeEnd,
    setShowVoucherModal,
    setVoucherForm,
    navTabs,
  } = useFinanceView();
  return (
    <>
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-luxury-brown-950 p-6 rounded-2xl border border-luxury-gold-500/30 shadow-xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-3 bg-luxury-gold-500/20 rounded-xl border border-luxury-gold-500/40 text-luxury-gold-400">
              <Landmark className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-serif font-bold text-white tracking-wide">
                Financial Management & Accounting Engine
              </h1>
              <p className="text-xs text-luxury-gold-300 mt-1">
                Multi-Property Ledger • GST Tax Compliance • Real-time Cash Flow • Daily Shift Reconciliation
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button 
            onClick={() => { setVoucherForm(v => ({ ...v, voucherType: 'Payment Voucher' })); setShowVoucherModal(true); }}
            className="px-4 py-2.5 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Issue Payment Voucher
          </button>
          <button 
            onClick={() => { setVoucherForm(v => ({ ...v, voucherType: 'Receipt Voucher' })); setShowVoucherModal(true); }}
            className="px-4 py-2.5 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-luxury-gold-300 border border-luxury-gold-500/40 font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2"
          >
            <Plus className="w-4 h-4" /> Issue Receipt Voucher
          </button>
        </div>
      </div>

      {/* Horizontal Sub-Nav Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-luxury-gold-500/20 border-b border-luxury-brown-800">
        {navTabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeSubTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => changeSubTab(tab.id)}
              className={`
                flex items-center gap-2 px-3.5 py-2 text-xs font-serif font-bold rounded-xl whitespace-nowrap transition-all shrink-0
                ${isActive 
                  ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-md scale-102' 
                  : 'bg-luxury-brown-950/60 text-luxury-brown-200 hover:bg-luxury-brown-800 hover:text-white border border-luxury-brown-800'
                }
              `}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-luxury-brown-950' : 'text-luxury-gold-400'}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* GLOBAL FINANCE DATE & TIMELINE FILTER BAR (Visible on all sub-tabs) */}
      <div className="bg-luxury-brown-950 p-4 rounded-2xl border border-luxury-gold-500/30 shadow-xl flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Left: Heading + Presets */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-luxury-gold-500/20 text-luxury-gold-400 border border-luxury-gold-500/30">
              <Calendar className="w-4 h-4" />
            </span>
            <div>
              <div className="text-xs font-serif font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <span>Finance Date Filter</span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-luxury-gold-500 text-luxury-brown-950 font-bold">
                  {dateFilterPreset === 'today' ? 'TODAY (DEFAULT)' : dateFilterPreset.toUpperCase()}
                </span>
              </div>
              <p className="text-[10px] text-luxury-brown-300">
                Data filtered for selected timeline across all finance sub-tabs
              </p>
            </div>
          </div>

          {/* Preset Buttons */}
          <div className="flex flex-wrap items-center gap-1.5 bg-luxury-brown-900/80 p-1 rounded-xl border border-luxury-brown-800">
            {[
              { id: 'today', label: 'Today Only' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'thisWeek', label: 'This Week' },
              { id: 'thisMonth', label: 'This Month' },
              { id: 'custom', label: 'Custom Range' },
              { id: 'all', label: 'All Dates' }
            ].map(preset => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDateFilterPreset(preset.id as any)}
                className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                  dateFilterPreset === preset.id
                    ? 'bg-luxury-gold-500 text-luxury-brown-950 font-bold shadow-xs'
                    : 'text-luxury-brown-300 hover:text-white hover:bg-luxury-brown-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* Right: Date Range Inputs + Active Range pill */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-luxury-brown-900/90 px-3 py-1.5 rounded-xl border border-luxury-brown-800 text-xs">
            <span className="text-luxury-gold-400 font-medium">From:</span>
            <input
              type="date"
              value={dateFilterPreset === 'custom' ? customStartDate : computedRangeStart}
              onChange={e => {
                setCustomStartDate(e.target.value);
                setDateFilterPreset('custom');
              }}
              className="bg-luxury-brown-950 border border-luxury-brown-700 rounded-lg px-2 py-1 text-white font-mono text-xs focus:ring-1 focus:ring-luxury-gold-500"
            />
            <span className="text-luxury-gold-400 font-medium">To:</span>
            <input
              type="date"
              value={dateFilterPreset === 'custom' ? customEndDate : computedRangeEnd}
              onChange={e => {
                setCustomEndDate(e.target.value);
                setDateFilterPreset('custom');
              }}
              className="bg-luxury-brown-950 border border-luxury-brown-700 rounded-lg px-2 py-1 text-white font-mono text-xs focus:ring-1 focus:ring-luxury-gold-500"
            />
          </div>

          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-luxury-gold-500/10 border border-luxury-gold-500/20 text-[11px] font-mono text-luxury-gold-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Range: {computedRangeStart} ➔ {computedRangeEnd}</span>
          </div>

          {dateFilterPreset !== 'today' && (
            <button
              type="button"
              onClick={() => {
                setDateFilterPreset('today');
                setRefTodayDate(getTodayIst());
              }}
              className="px-3 py-1.5 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-luxury-gold-300 hover:text-white text-xs font-semibold rounded-xl border border-luxury-gold-500/30 transition-all flex items-center gap-1 cursor-pointer"
              title="Reset date filter back to today"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Reset Today
            </button>
          )}
        </div>
      </div>

    </>
  );
};
