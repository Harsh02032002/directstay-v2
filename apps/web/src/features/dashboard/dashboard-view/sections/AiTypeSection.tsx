import React from 'react';
import { Users, DoorOpen, CalendarCheck, CreditCard, Banknote, ArrowUpRight, Sparkles, GlassWater, ShieldCheck, Brain, Loader2 } from 'lucide-react';
import { useDashboardView } from '../context';

export const AiTypeSection: React.FC = () => {
  const {
    currentRole,
    setActiveTab,
    setSelectedBookingForInvoice,
    hotelName,
    setActiveControlTab,
    setIsSaraiModalOpen,
    selectedAiType,
    aiLoading,
    aiResult,
    isAiDemoMode,
    todayStr,
    activeHotelTrialInfo,
    totalRoomsCount,
    occupiedRoomsCount,
    availableRoomsCount,
    dirtyRoomsCount,
    blockedRoomsCount,
    occupancyRate,
    todayCheckinsCount,
    todayCheckoutsCount,
    totalGuestsInHouse,
    todayWaterBottlesConsumed,
    totalWaterBottlesConsumed,
    todayRevenue,
    cashCollection,
    onlineCollection,
    pendingPayments,
    todayArrivals,
    todayDepartures,
    triggerAiAnalysis,
  } = useDashboardView();
  return (
    <>
{/* 7-Day Free Trial Status & Countdown Banner (Shown when hotel is on 7-Day Free Trial) */}
{activeHotelTrialInfo && (
        <div className={`rounded-2xl p-4 border shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
          activeHotelTrialInfo.remainingDays <= 2
            ? 'bg-gradient-to-r from-amber-950 via-luxury-brown-900 to-amber-950 border-amber-500/50 text-white'
            : 'bg-gradient-to-r from-luxury-brown-950 via-luxury-brown-900 to-luxury-brown-950 border-luxury-gold-500/40 text-white'
        }`}>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase tracking-widest font-bold bg-[#D4AF37] text-black">
                7-Day Free Trial Active
              </span>
              <span className="text-xs font-mono text-luxury-gold-300">
                Trial Start: <strong>{activeHotelTrialInfo.startStr}</strong> • Trial Expiry: <strong>{activeHotelTrialInfo.expiryStr}</strong>
              </span>
            </div>
            <p className="text-xs text-luxury-beige-200">
              {activeHotelTrialInfo.isExpired
                ? 'Your 7-day free trial has expired. Your hotel data is 100% safe — upgrade to a monthly, 6-month, or annual plan to continue uninterrupted operations.'
                : `You have ${activeHotelTrialInfo.remainingDays} day${activeHotelTrialInfo.remainingDays === 1 ? '' : 's'} remaining in your 7-day free trial. All rooms, bookings, and billing data remain saved when you upgrade.`}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="px-3 py-1.5 rounded-xl bg-black/40 border border-luxury-gold-500/30 text-center">
              <span className="block text-lg font-serif font-bold text-[#D4AF37] leading-none">{activeHotelTrialInfo.remainingDays}</span>
              <span className="text-[9px] uppercase font-mono tracking-wider text-gray-300">Days Left</span>
            </div>
            <button
              onClick={() => setActiveTab('subscription')}
              className="px-4 py-2.5 rounded-xl bg-[#D4AF37] hover:bg-[#c29d2f] text-black font-bold text-xs transition-all cursor-pointer shadow-md"
            >
              Upgrade Subscription →
            </button>
          </div>
        </div>
      )}
{/* Upper Welcome Header */}
<div className="flex flex-col md:flex-row md:items-center justify-between bg-luxury-brown-900 border border-luxury-gold-500/20 rounded-2xl p-6 text-white overflow-hidden relative shadow-lg">
        <div className="absolute right-0 top-0 w-80 h-80 bg-radial from-luxury-gold-500/10 to-transparent pointer-events-none rounded-full" />
        <div className="z-10 space-y-2">
          <div className="flex items-center gap-2 text-luxury-gold-300 font-medium">
            <Sparkles className="w-4 h-4 animate-pulse text-luxury-gold-400" />
            <span className="text-xs uppercase tracking-widest font-mono">{hotelName || 'Hotel'} PMS Workspace</span>
          </div>
          <h1 className="text-3xl font-serif tracking-wide font-medium">
            {hotelName || 'Hotel Hub'}: <span className="text-luxury-gold-300 capitalize">{currentRole.toLowerCase()} control panel</span>
          </h1>
          <p className="text-luxury-brown-200 text-xs max-w-xl">
            Reference operating clock set on: <span className="text-white font-mono font-bold">{todayStr}</span>. Operating with authority of <strong className="text-luxury-gold-300 capitalize">{currentRole}</strong>.
          </p>
        </div>
        <div className="mt-4 md:mt-0 z-10 flex gap-2.5 flex-wrap">
          <button 
            onClick={() => setActiveTab('todayBookings')} 
            className="px-4 py-2 rounded-lg bg-[#15805D] hover:bg-[#166534] text-white font-serif font-semibold text-xs transition-all flex items-center gap-1.5 shadow"
          >
            Today's Desk
          </button>
          <button 
            onClick={() => setActiveTab('checkin')} 
            className="px-4 py-2.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] text-[color:var(--ds-primary,#17120F)] font-bold text-xs transition-all shadow-md flex items-center gap-1.5"
          >
            Check-In Desk <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
          <button 
            onClick={() => setActiveTab('rooms')} 
            className="px-4 py-2.5 rounded-lg border border-luxury-gold-500/30 bg-luxury-gold-500/20 hover:bg-luxury-gold-500/30 text-luxury-gold-200 font-serif font-bold text-xs transition-all flex items-center gap-1.5 shadow-sm"
          >
            Room Management
          </button>
          <button 
            onClick={() => setActiveTab('calendar')} 
            className="px-4 py-2.5 rounded-lg border border-luxury-brown-300/30 bg-luxury-brown-800 hover:bg-luxury-brown-700 text-luxury-beige-100 font-medium text-xs transition-all flex items-center gap-1.5"
          >
            Room Matrix
          </button>
        </div>
      </div>
{/* 7 QUICK ACTIONS BUTTONS */}
<div className="bg-white border border-slate-200 p-5 rounded-2xl shadow-sm no-print space-y-4">
        <div className="flex justify-between items-center border-b border-slate-200 pb-3">
          <h3 className="text-xs font-mono font-extrabold uppercase tracking-wider text-slate-800 flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-amber-100 text-amber-700"><Sparkles className="w-4 h-4" /></span>
            Operational Fast-Track
          </h3>
          <span className="text-[11px] font-mono text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md font-bold">7 Instant Hotkeys</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <button
            onClick={() => setActiveTab('bookings')}
            className="flex flex-col items-center justify-center p-4 bg-slate-50/80 hover:bg-amber-50 border-2 border-slate-200/90 hover:border-amber-400 rounded-xl transition-all duration-200 group text-center cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-xl bg-amber-100/80 text-amber-700 mb-2 transition-transform group-hover:scale-110">
              <CalendarCheck className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-slate-900 block leading-tight">Advance Booking</span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 mt-1 leading-none">Reservations Desk</span>
          </button>
          
          <button
            onClick={() => setActiveTab('checkin')}
            className="flex flex-col items-center justify-center p-4 bg-slate-50/80 hover:bg-amber-50 border-2 border-slate-200/90 hover:border-amber-400 rounded-xl transition-all duration-200 group text-center cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-xl bg-yellow-100/80 text-yellow-800 mb-2 transition-transform group-hover:scale-110">
              <Users className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-slate-900 block leading-tight">New Check-In</span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 mt-1 leading-none">Instant Entry</span>
          </button>

          <button
            onClick={() => {
              setSelectedBookingForInvoice?.(null);
              setActiveTab('todayBookings');
            }}
            className="flex flex-col items-center justify-center p-4 bg-slate-50/80 hover:bg-teal-50 border-2 border-slate-200/90 hover:border-teal-400 rounded-xl transition-all duration-200 group text-center cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-xl bg-teal-100/80 text-teal-700 mb-2 transition-transform group-hover:scale-110">
              <DoorOpen className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-slate-900 block leading-tight">New Check-Out</span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 mt-1 leading-none">Settle Account</span>
          </button>

          <button
            onClick={() => {
              setActiveControlTab('water');
              setTimeout(() => {
                document.getElementById('operations-log')?.scrollIntoView({ behavior: 'smooth' });
              }, 100);
            }}
            className="flex flex-col items-center justify-center p-4 bg-slate-50/80 hover:bg-blue-50 border-2 border-slate-200/90 hover:border-blue-400 rounded-xl transition-all duration-200 group text-center cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-xl bg-blue-100/80 text-blue-700 mb-2 transition-transform group-hover:scale-110">
              <GlassWater className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-slate-900 block leading-tight">Add Water Bottle</span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 mt-1 leading-none">Log Consumption</span>
          </button>

          <button
            onClick={() => setActiveTab('expenses')}
            className="flex flex-col items-center justify-center p-4 bg-slate-50/80 hover:bg-orange-50 border-2 border-slate-200/90 hover:border-orange-400 rounded-xl transition-all duration-200 group text-center cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-xl bg-orange-100/80 text-orange-700 mb-2 transition-transform group-hover:scale-110">
              <CreditCard className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-slate-900 block leading-tight">Add Expense</span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 mt-1 leading-none">Post Outflows</span>
          </button>

          <button
            onClick={() => setActiveTab('invoice')}
            className="flex flex-col items-center justify-center p-4 bg-slate-50/80 hover:bg-emerald-50 border-2 border-slate-200/90 hover:border-emerald-400 rounded-xl transition-all duration-200 group text-center cursor-pointer shadow-xs hover:shadow-md hover:-translate-y-0.5"
          >
            <div className="p-2.5 rounded-xl bg-emerald-100/80 text-emerald-700 mb-2 transition-transform group-hover:scale-110">
              <Banknote className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-slate-900 block leading-tight">Generate Invoice</span>
            <span className="text-[10px] font-mono font-semibold text-slate-500 mt-1 leading-none">Bill Generation</span>
          </button>

          <button
            onClick={() => setIsSaraiModalOpen(true)}
            className="flex flex-col items-center justify-center p-4 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#1E1713] border-2 border-[color:var(--ds-accent,#C49A3A)]/50 rounded-xl transition-all duration-200 group text-center shadow-md hover:shadow-lg hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="p-2.5 rounded-xl bg-[color:var(--ds-accent,#C49A3A)]/20 text-[color:var(--ds-accent,#C49A3A)] mb-2 transition-transform group-hover:scale-110">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <span className="text-sm font-sans font-extrabold text-luxury-gold-300 block leading-tight">Sarai Report</span>
            <span className="text-[10px] font-mono font-semibold text-[color:var(--ds-accent,#C49A3A)] mt-1 leading-none">Police Form C</span>
          </button>
        </div>
      </div>
{/* Specialty Dashboard for HOTEL OWNER */}
{currentRole === 'Owner' && (
        <div className="bg-[color:var(--ds-primary,#17120F)] border border-[color:var(--ds-accent,#C49A3A)]/25 p-6 rounded-2xl text-white space-y-6 shadow-xl">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-luxury-gold-500/20 pb-4 gap-2">
            <div className="flex items-center gap-2.5">
              <Brain className="w-6 h-6 text-[color:var(--ds-accent,#C49A3A)] animate-pulse" />
              <div>
                <h2 className="text-base font-serif font-bold text-luxury-gold-100">Boutique Executive Advisor Core</h2>
                <p className="text-[10px] text-luxury-gold-300/70 font-mono">Consolidated parameters & live AI intelligence</p>
              </div>
            </div>
            <span className="text-[10px] bg-luxury-gold-500/10 border border-[color:var(--ds-accent,#C49A3A)]/40 text-luxury-gold-300 rounded-lg px-2.5 py-1 font-mono uppercase tracking-wider">
              Secure Owner audit
            </span>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-mono">
            <div className="p-3.5 bg-[#231B16] rounded-xl border border-luxury-brown-800">
              <span className="text-[10px] text-gray-400 uppercase">Average Daily Tariff (ADR)</span>
              <p className="text-xl font-serif font-bold text-[color:var(--ds-accent,#C49A3A)] mt-1 font-mono">
                ₹{occupiedRoomsCount > 0 ? Math.round(todayRevenue / occupiedRoomsCount).toLocaleString() : '0'}
              </p>
              <span className="text-[9px] text-[color:var(--ds-accent,#C49A3A)] font-sans">Across active stays</span>
            </div>
            <div className="p-3.5 bg-[#231B16] rounded-xl border border-luxury-brown-800">
              <span className="text-[10px] text-gray-400 uppercase">RevPAR (Rev/Avail Rm)</span>
              <p className="text-xl font-serif font-bold text-[#15805D] mt-1 font-mono">₹{(todayRevenue / (totalRoomsCount || 1)).toFixed(0)}</p>
              <span className="text-[9px] text-gray-500 font-sans">Active room division yield</span>
            </div>
            <div className="p-3.5 bg-[#231B16] rounded-xl border border-luxury-brown-800">
              <span className="text-[10px] text-gray-400 uppercase">Cash Reserve Liquidity %</span>
              <p className="text-xl font-serif font-bold text-white mt-1 font-mono">
                {cashCollection + onlineCollection > 0 ? Math.round((cashCollection / (cashCollection + onlineCollection)) * 100) : 0}%
              </p>
              <span className="text-[9px] text-gray-400 font-mono text-ellipsis overflow-hidden block">Vault: ₹{cashCollection.toLocaleString()}</span>
            </div>
            <div className="p-3.5 bg-[#231B16] rounded-xl border border-luxury-brown-800">
              <span className="text-[10px] text-gray-400 uppercase">Dynamic In-House Guests</span>
              <p className="text-xl font-serif font-bold text-[color:var(--ds-accent,#C49A3A)] mt-1 font-mono">{totalGuestsInHouse} Guests</p>
              <span className="text-[9px] text-emerald-400 font-sans">Active companion index</span>
            </div>
          </div>

          {/* AI Features Interactive Hotkeys Grid */}
          <div className="space-y-3 pt-3 border-t border-luxury-gold-500/10">
            <h3 className="text-xs font-mono uppercase tracking-wider text-luxury-gold-300 font-bold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Execute AI Operational Analysis:
            </h3>

            <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs font-mono">
              <button
                onClick={() => triggerAiAnalysis('revenue')}
                className={`px-3 py-2.5 rounded-xl border font-bold tracking-wide transition-all cursor-pointer ${
                  selectedAiType === 'revenue' 
                    ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)]' 
                    : 'bg-[#231B16] hover:bg-[#2F241E] text-white border-luxury-brown-800'
                }`}
              >
                AI Revenue Summary
              </button>
              <button
                onClick={() => triggerAiAnalysis('occupancy')}
                className={`px-3 py-2.5 rounded-xl border font-bold tracking-wide transition-all cursor-pointer ${
                  selectedAiType === 'occupancy' 
                    ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)]' 
                    : 'bg-[#231B16] hover:bg-[#2F241E] text-white border-luxury-brown-800'
                }`}
              >
                AI Occupancy Analysis
              </button>
              <button
                onClick={() => triggerAiAnalysis('forecast')}
                className={`px-3 py-2.5 rounded-xl border font-bold tracking-wide transition-all cursor-pointer ${
                  selectedAiType === 'forecast' 
                    ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)]' 
                    : 'bg-[#231B16] hover:bg-[#2F241E] text-white border-luxury-brown-800'
                }`}
              >
                AI Booking Forecast
              </button>
              <button
                onClick={() => triggerAiAnalysis('monthly')}
                className={`px-3 py-2.5 rounded-xl border font-bold tracking-wide transition-all cursor-pointer ${
                  selectedAiType === 'monthly' 
                    ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)]' 
                    : 'bg-[#231B16] hover:bg-[#2F241E] text-white border-luxury-brown-800'
                }`}
              >
                AI Monthly Synopsis
              </button>
              <button
                onClick={() => triggerAiAnalysis('expense')}
                className={`px-3 py-2.5 rounded-xl border font-bold tracking-wide transition-all col-span-2 md:col-span-1 cursor-pointer ${
                  selectedAiType === 'expense' 
                    ? 'bg-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)]' 
                    : 'bg-[#231B16] hover:bg-[#2F241E] text-white border-luxury-brown-800'
                }`}
              >
                AI Expense Analysis
              </button>
            </div>

            {/* AI Interactive Analysis Output Panel */}
            {selectedAiType && (
              <div className="bg-[#120E0B] border border-[color:var(--ds-accent,#C49A3A)]/20 rounded-xl p-5 space-y-3.5 mt-4 text-xs font-mono">
                <div className="flex justify-between items-center border-b border-luxury-brown-850/60 pb-2">
                  <div className="flex items-center gap-2">
                    <Brain className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
                    <span className="font-mono text-[10px] tracking-wider uppercase text-luxury-gold-300">
                      Deep analysis: <strong className="text-white capitalize">{selectedAiType} advisor</strong>
                    </span>
                  </div>
                  {isAiDemoMode && (
                    <span className="text-[8.5px] font-mono text-amber-500 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 font-bold uppercase">
                      Demo Mode Falling Back
                    </span>
                  )}
                </div>

                {aiLoading ? (
                  <div className="py-12 flex flex-col items-center justify-center gap-2">
                    <Loader2 className="w-8 h-8 text-[color:var(--ds-accent,#C49A3A)] animate-spin" />
                    <span className="font-mono text-[10px] text-gray-400 uppercase tracking-widest animate-pulse">Running Hospitality Gemini Engines...</span>
                  </div>
                ) : (
                  <div className="leading-relaxed font-sans text-gray-200 whitespace-pre-wrap text-[11.5px] max-w-full overflow-hidden">
                    {/* Render headings and lists cleanly */}
                    {aiResult?.split('\n').map((line, i) => {
                      if (line.trim().startsWith('###')) {
                        return <h4 key={i} className="text-md font-serif font-bold text-luxury-gold-300 mt-3 mb-1">{line.replace('###', '').trim()}</h4>;
                      } else if (line.trim().startsWith('####')) {
                        return <h5 key={i} className="text-sm font-serif font-bold text-[color:var(--ds-accent,#C49A3A)] mt-3 mb-1">{line.replace('####', '').trim()}</h5>;
                      } else if (line.trim().startsWith('*') || line.trim().startsWith('-')) {
                        const cleanLine = line.trim().substring(1).trim();
                        // check bold text inside list e.g. **Title**: value
                        if (cleanLine.includes('**')) {
                          const parts = cleanLine.split('**');
                          // parts[0] is empty, parts[1] is bold title, parts[2] is normal text
                          return (
                            <div key={i} className="flex items-start gap-2 pl-2 my-1">
                              <span className="text-[color:var(--ds-accent,#C49A3A)] mt-1">•</span>
                              <span>
                                <strong>{parts[1]}</strong>
                                {parts.slice(2).join('**')}
                              </span>
                            </div>
                          );
                        }
                        return (
                          <div key={i} className="flex items-start gap-2 pl-2 my-1">
                            <span className="text-[color:var(--ds-accent,#C49A3A)] mt-1">•</span>
                            <span>{cleanLine}</span>
                          </div>
                        );
                      } else if (line.trim().includes('**')) {
                        // text contains bold blocks
                        const parts = line.split('**');
                        return (
                          <p key={i} className="my-1.5">
                            {parts.map((part, idx) => idx % 2 === 1 ? <strong key={idx} className="text-white">{part}</strong> : part)}
                          </p>
                        );
                      } else {
                        return <p key={i} className="my-1.5">{line}</p>;
                      }
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
{/* CORE LIVE KPIs GRID (9 Indicators) */}
<div className="space-y-3">
        <h2 className="text-xs font-mono uppercase tracking-wider text-slate-800 font-extrabold border-b border-slate-300 pb-2 flex justify-between items-center">
          <span>Operational KPIs Desk</span>
          <span className="text-[11px] text-slate-600 bg-white border border-slate-200 px-2.5 py-0.5 rounded-md font-bold">Reference Clock: Today</span>
        </h2>
        
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-9 gap-3.5">
          {/* 1. Today Arrivals */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[color:var(--ds-accent,#C49A3A)] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] uppercase block font-extrabold tracking-tight">Planned Arrivals</span>
            <span className="text-2xl font-sans font-extrabold text-[#263449] block mt-1.5 tracking-tight">{todayArrivals.length}</span>
            <span className="inline-block text-[10px] font-bold text-[#9E7822] bg-[#FCF9F1] border border-[#DFC47B] px-2 py-0.5 rounded-full mt-1.5">{todayCheckinsCount} remaining</span>
          </div>

          {/* 2. Today Departures */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#D92D4B] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] uppercase block font-extrabold tracking-tight">Planned Departures</span>
            <span className="text-2xl font-sans font-extrabold text-[#263449] block mt-1.5 tracking-tight">{todayDepartures.length}</span>
            <span className="inline-block text-[10px] font-bold text-[#D92D4B] bg-[#FFF1F3] border border-[#FECDD6] px-2 py-0.5 rounded-full mt-1.5">{todayCheckoutsCount} pending invoice</span>
          </div>

          {/* 3. Current Occupancy */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#263449] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] uppercase block font-extrabold tracking-tight">Occupancy Rate</span>
            <span className="text-2xl font-sans font-extrabold text-[#263449] block mt-1.5 tracking-tight">{occupancyRate}%</span>
            <span className="inline-block text-[10px] font-bold text-[#15805D] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full mt-1.5">{occupiedRoomsCount} Sold rooms</span>
          </div>

          {/* 4. Available Rooms */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#15805D] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] uppercase block font-extrabold tracking-tight">Available Rooms</span>
            <span className="text-2xl font-sans font-extrabold text-[#15805D] block mt-1.5 tracking-tight">{availableRoomsCount}</span>
            <span className="inline-block text-[10px] font-bold text-[#263449] bg-[#F4F6F9] border border-slate-200 px-2 py-0.5 rounded-full mt-1.5">Vacant / clean</span>
          </div>

          {/* 5. Total Guests In House */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[color:var(--ds-accent,#C49A3A)] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] uppercase block font-extrabold tracking-tight">Guests In-House</span>
            <span className="text-2xl font-sans font-extrabold text-[color:var(--ds-accent,#C49A3A)] block mt-1.5 tracking-tight">{totalGuestsInHouse}</span>
            <span className="inline-block text-[10px] font-bold text-[#9E7822] bg-[#FCF9F1] border border-[#DFC47B] px-2 py-0.5 rounded-full mt-1.5">Companions tracked</span>
          </div>

          {/* 6. Today Revenue */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#15805D] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#15805D] uppercase block font-extrabold tracking-tight">Today Revenue</span>
            <span className="text-xl font-sans font-extrabold text-[#15805D] block mt-2 tracking-tight">₹{todayRevenue.toLocaleString()}</span>
            <span className="inline-block text-[10px] font-bold text-[#15805D] bg-[#ECFDF5] border border-[#A7F3D0] px-2 py-0.5 rounded-full mt-1.5">Advance + Bill out</span>
          </div>

          {/* 7. Pending Payments */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[#D92D4B] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#D92D4B] uppercase block font-extrabold tracking-tight">Pending Amount</span>
            <span className="text-xl font-sans font-extrabold text-[#D92D4B] block mt-2 tracking-tight">₹{pendingPayments.toLocaleString()}</span>
            <span className="inline-block text-[10px] font-bold text-[#D92D4B] bg-[#FFF1F3] border border-[#FECDD6] px-2 py-0.5 rounded-full mt-1.5">Unsettled accounts</span>
          </div>

          {/* 8. Water Bottle Consumption */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[color:var(--ds-accent,#C49A3A)] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] block font-extrabold uppercase tracking-tight">Today Bottles</span>
            <span className="text-2xl font-sans font-extrabold text-[#263449] block mt-1.5 tracking-tight">{todayWaterBottlesConsumed}</span>
            <span className="inline-block text-[10px] font-bold text-[#263449] bg-[#F4F6F9] border border-slate-200 px-2 py-0.5 rounded-full mt-1.5">Total count: {totalWaterBottlesConsumed}</span>
          </div>

          {/* 9. Housekeeping Statuses */}
          <div className="bg-white border border-slate-200 border-t-4 border-t-[color:var(--ds-primary,#17120F)] p-4 rounded-xl xl:col-span-1 text-center shadow-sm">
            <span className="text-[10.5px] font-mono text-[#263449] uppercase block font-extrabold tracking-tight">Dirty / Blocked</span>
            <span className="text-base font-sans font-extrabold block mt-2.5 text-[#263449]">
              {dirtyRoomsCount} Dirty / {blockedRoomsCount} Blk
            </span>
            <span className="inline-block text-[10px] font-bold text-[#263449] bg-[#F4F6F9] border border-slate-200 px-2 py-0.5 rounded-full mt-1.5">Status monitors</span>
          </div>
        </div>
      </div>
{/* STAFF SUMMARY SECTION */}
    </>
  );
};
