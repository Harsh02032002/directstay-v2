import React from 'react';
import { LayoutDashboard, Users, CreditCard, ArrowUpRight, Sparkles, GlassWater, RefreshCw, UserCheck, UserX, Briefcase, Headphones, UserPlus } from 'lucide-react';
import { useDashboardView } from '../context';

export const Part2Section: React.FC = () => {
  const {
    rooms,
    setActiveTab,
    chartTimeframe,
    setChartTimeframe,
    activeControlTab,
    setActiveControlTab,
    logRoom,
    setLogRoom,
    logBottleCount,
    setLogBottleCount,
    logIsChargeable,
    setLogIsChargeable,
    logUnitPrice,
    setLogUnitPrice,
    hkRoom,
    setHkRoom,
    hkStatus,
    setHkStatus,
    opsSuccess,
    occupiedRoomsCount,
    availableRoomsCount,
    dirtyRoomsCount,
    blockedRoomsCount,
    maintenanceRoomsCount,
    reservedRoomsCount,
    occupancyRate,
    totalStaffCount,
    activeStaffCount,
    inactiveStaffCount,
    managersCount,
    receptionistsCount,
    housekeepingCount,
    cashiersCount,
    otherStaffCount,
    activeChartData,
    maxAmount,
    getActiveStayForRoom,
    occupiedRoomsWithStay,
    waterBottleInventoryProduct,
    handleLogWaterBottleSubmit,
    handleUpdateRoomStatusSubmit,
  } = useDashboardView();
  return (
    <>
<div className="space-y-3" id="staff-summary-section">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-300 pb-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-luxury-gold-600" />
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-800 font-extrabold">
              Staff Summary & Roster Metrics
            </h2>
            <span className="text-[10.5px] text-amber-900 bg-amber-100 border border-amber-300 rounded-full px-2.5 py-0.5 font-bold">
              Excludes Admin Accounts
            </span>
          </div>
          <button
            onClick={() => setActiveTab('staff')}
            className="text-xs font-bold text-slate-800 hover:text-amber-700 bg-white border border-slate-200 px-3 py-1 rounded-lg shadow-2xs flex items-center gap-1 cursor-pointer transition-colors"
          >
            Manage Staff Members <ArrowUpRight className="w-3.5 h-3.5 text-amber-600" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3.5">
          {/* Card 1: Total Staff */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-slate-800 hover:border-amber-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-600 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Total Staff</span>
              <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-amber-500 group-hover:text-white transition-colors">
                <Users className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-slate-900 block tracking-tight">{totalStaffCount}</span>
            <span className="text-[10px] text-slate-600 font-semibold block mt-1">Non-admin staff</span>
          </div>

          {/* Card 2: Active Staff */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-emerald-500 hover:border-emerald-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-emerald-800 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Active Staff</span>
              <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <UserCheck className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-emerald-700 block tracking-tight">{activeStaffCount}</span>
            <span className="text-[10px] text-emerald-700 font-semibold block mt-1">On active roster</span>
          </div>

          {/* Card 3: Inactive Staff */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-rose-500 hover:border-rose-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-rose-800 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Inactive Staff</span>
              <div className="p-1.5 rounded-lg bg-rose-100 text-rose-700 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                <UserX className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-rose-700 block tracking-tight">{inactiveStaffCount}</span>
            <span className="text-[10px] text-rose-700 font-semibold block mt-1">Off duty / suspended</span>
          </div>

          {/* Card 4: Managers */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-purple-500 hover:border-purple-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-700 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Managers</span>
              <div className="p-1.5 rounded-lg bg-purple-100 text-purple-700 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                <Briefcase className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-slate-900 block tracking-tight">{managersCount}</span>
            <span className="text-[10px] text-slate-600 font-semibold block mt-1">Management leads</span>
          </div>

          {/* Card 5: Receptionists */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-blue-500 hover:border-blue-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-700 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Receptionists</span>
              <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                <Headphones className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-slate-900 block tracking-tight">{receptionistsCount}</span>
            <span className="text-[10px] text-slate-600 font-semibold block mt-1">Front desk team</span>
          </div>

          {/* Card 6: Housekeeping */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-teal-500 hover:border-teal-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-700 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Housekeeping</span>
              <div className="p-1.5 rounded-lg bg-teal-100 text-teal-700 group-hover:bg-teal-600 group-hover:text-white transition-colors">
                <Sparkles className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-slate-900 block tracking-tight">{housekeepingCount}</span>
            <span className="text-[10px] text-slate-600 font-semibold block mt-1">Sanitation & Rooms</span>
          </div>

          {/* Card 7: Cashiers */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-amber-500 hover:border-amber-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-700 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Cashiers</span>
              <div className="p-1.5 rounded-lg bg-amber-100 text-amber-700 group-hover:bg-amber-600 group-hover:text-white transition-colors">
                <CreditCard className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-slate-900 block tracking-tight">{cashiersCount}</span>
            <span className="text-[10px] text-slate-600 font-semibold block mt-1">Accounts & Billing</span>
          </div>

          {/* Card 8: Other Staff */}
          <div 
            onClick={() => setActiveTab('staff')}
            className="bg-white border border-slate-200 border-t-4 border-t-slate-500 hover:border-slate-400 p-4 rounded-xl shadow-sm hover:shadow-md transition-all cursor-pointer group"
          >
            <div className="flex items-center justify-between text-slate-700 mb-1.5">
              <span className="text-[10.5px] font-mono uppercase font-extrabold tracking-tight">Other Staff</span>
              <div className="p-1.5 rounded-lg bg-slate-100 text-slate-700 group-hover:bg-slate-700 group-hover:text-white transition-colors">
                <UserPlus className="w-3.5 h-3.5" />
              </div>
            </div>
            <span className="text-2xl font-sans font-extrabold text-slate-900 block tracking-tight">{otherStaffCount}</span>
            <span className="text-[10px] text-slate-600 font-semibold block mt-1">Kitchen, Security, etc.</span>
          </div>
        </div>
      </div>
{/* QUICK LOG CONTROL CENTER + STATUS GAUGE (Row Layout) */}
<div id="operations-log" className="grid grid-cols-1 lg:grid-cols-12 gap-6 no-print">
        {/* LOG PANEL (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-luxury-brown-200/50 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex border-b border-luxury-brown-100 pb-2 mb-4 justify-between items-center">
              <h3 className="text-sm font-serif font-bold text-luxury-brown-900 flex items-center gap-1">
                <LayoutDashboard className="w-4 h-4 text-luxury-gold-500" /> Ground Operations Log
              </h3>
              <div className="flex gap-1.5 p-0.5 bg-luxury-beige-100 rounded-lg text-[10px]">
                <button
                  onClick={() => setActiveControlTab('water')}
                  className={`px-3 py-1 font-semibold rounded-md transition-all ${
                    activeControlTab === 'water' ? 'bg-luxury-brown-950 text-white' : 'text-luxury-brown-600'
                  }`}
                >
                  Water Tracking
                </button>
                <button
                  onClick={() => setActiveControlTab('housekeeping')}
                  className={`px-3 py-1 font-semibold rounded-md transition-all ${
                    activeControlTab === 'housekeeping' ? 'bg-luxury-brown-950 text-white' : 'text-luxury-brown-600'
                  }`}
                >
                  Room Status Switcher
                </button>
              </div>
            </div>

            {opsSuccess && (
              <div className="mb-4 bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs p-2 rounded-lg font-mono font-bold text-center">
                ✓ {opsSuccess}
              </div>
            )}

            {/* TAB 1: WATER LOG */}
            {activeControlTab === 'water' && (
              <form onSubmit={handleLogWaterBottleSubmit} className="space-y-3">
                <p className="text-[11px] text-luxury-brown-405 italic">
                  Issue mineral water bottles to occupied suites with an active stay. Chargeable bottles post directly to the guest folio; complimentary bottles remain ₹0.
                </p>
                {waterBottleInventoryProduct && (
                  <div className="flex items-center justify-between bg-luxury-beige-50 border border-luxury-brown-100 rounded-lg px-3 py-1.5 text-[11px]">
                    <span className="text-luxury-brown-600 font-semibold">Inventory ({waterBottleInventoryProduct.name}):</span>
                    <span className={`font-mono font-bold ${waterBottleInventoryProduct.currentStock > 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                      {waterBottleInventoryProduct.currentStock} {waterBottleInventoryProduct.unit || 'Bottles'} in stock
                    </span>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-600">Occupied Room *</label>
                    <select
                      required
                      value={logRoom}
                      onChange={(e) => setLogRoom(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg bg-white"
                    >
                      <option value="">Select Occupied Room</option>
                      {occupiedRoomsWithStay.map(r => {
                        const stay = getActiveStayForRoom(r.number);
                        return (
                          <option key={r.number} value={r.number}>
                            Rm {r.number} — {stay?.guestName || r.status}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-600">Bottle Quantity</label>
                    <input
                      type="number"
                      required
                      min="1"
                      max="20"
                      value={logBottleCount}
                      onChange={(e) => setLogBottleCount(Number(e.target.value))}
                      className="w-full px-3 py-2 border rounded-lg bg-white font-mono"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2 bg-luxury-beige-50/70 border border-luxury-brown-100 rounded-lg px-3 py-2 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer font-semibold text-luxury-brown-900">
                    <input
                      type="checkbox"
                      checked={logIsChargeable}
                      onChange={e => setLogIsChargeable(e.target.checked)}
                      className="rounded text-luxury-gold-500"
                    />
                    <span>Chargeable to Room Folio</span>
                  </label>
                  {logIsChargeable ? (
                    <div className="flex items-center gap-1 font-mono">
                      <span className="text-[10px] text-luxury-brown-500">₹/Bottle:</span>
                      <input
                        type="number"
                        min="0"
                        value={logUnitPrice}
                        onChange={e => setLogUnitPrice(Number(e.target.value))}
                        className="w-16 px-2 py-0.5 border rounded bg-white text-right font-bold"
                      />
                    </div>
                  ) : (
                    <span className="text-[11px] font-mono font-bold text-emerald-700">₹0 (Complimentary)</span>
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-300 font-bold rounded-xl text-xs transition duration-200 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <GlassWater className="w-3.5 h-3.5 text-luxury-gold-300" /> Log Water Issue
                </button>
              </form>
            )}

            {/* TAB 2: HOUSEKEEPING CONTROL */}
            {activeControlTab === 'housekeeping' && (
              <form onSubmit={handleUpdateRoomStatusSubmit} className="space-y-4">
                <p className="text-[11px] text-luxury-brown-405 italic">
                  Manually switch room operational statuses. Useful to set checked-out suites to "Dirty" or "Blocked" during maintenance repairs.
                </p>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-600">Select Room *</label>
                    <select
                      required
                      value={hkRoom}
                      onChange={(e) => setHkRoom(e.target.value)}
                      className="w-full px-3 py-2 border rounded-lg bg-white font-mono"
                    >
                      <option value="">Select Room</option>
                      {rooms.map(r => (
                        <option key={r.number} value={r.number}>
                          Suite #{r.number} (Current: {r.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="font-mono text-[10px] uppercase font-bold text-luxury-brown-600">Target Level</label>
                    <select
                      required
                      value={hkStatus}
                      onChange={(e) => setHkStatus(e.target.value as any)}
                      className="w-full px-3 py-2 border rounded-lg bg-white"
                    >
                      <option value="Available">Available (Vacant & Clean)</option>
                      <option value="Occupied">Occupied</option>
                      <option value="Reserved">Reserved</option>
                      <option value="Maintenance">Maintenance</option>
                      <option value="Dirty">Dirty (Requires Cleanup)</option>
                      <option value="Blocked">Blocked</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 bg-luxury-brown-950 hover:bg-luxury-brown-900 text-luxury-gold-300 font-bold rounded-xl text-xs transition duration-200 flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-luxury-gold-300" /> Save Housekeeping Status
                </button>
              </form>
            )}
          </div>
          
          <div className="text-[10px] text-gray-400 font-mono text-center pt-3 border-t border-dashed mt-4">
            Changes save to global secure browser state instantly.
          </div>
        </div>

        {/* RADIAL CHART OR RATIOS (6 cols) */}
        <div className="lg:col-span-6 bg-white border border-luxury-brown-200/50 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-base font-serif font-medium text-luxury-brown-900 border-b border-luxury-brown-100 pb-2 mb-4">
              Real-time Suite Distribution Gauge
            </h3>
            
            <div className="grid grid-cols-2 gap-4 my-2">
              {/* Radial circle representation */}
              <div className="flex flex-col items-center justify-center">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="56" cy="56" r="46" stroke="#f4efdf" strokeWidth="10" fill="transparent" />
                    <circle
                      cx="56"
                      cy="56"
                      r="46"
                      stroke="#caa05a"
                      strokeWidth="10"
                      fill="transparent"
                      strokeDasharray={2 * Math.PI * 46}
                      strokeDashoffset={2 * Math.PI * 46 * (1 - occupancyRate / 100)}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                    <span className="text-xl font-serif font-bold text-luxury-brown-900">{occupancyRate}%</span>
                    <span className="text-[8px] font-mono text-luxury-brown-405">Occupied</span>
                  </div>
                </div>
              </div>

              {/* Status color legends including Dirty and Blocked */}
              <div className="space-y-1.5 text-[11px] font-mono text-luxury-brown-800 flex flex-col justify-center">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full shrink-0" />
                  <span>Available: <strong>{availableRoomsCount} Rooms</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-luxury-gold-500 rounded-full shrink-0" />
                  <span>Occupied: <strong>{occupiedRoomsCount} Rooms</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-rose-500 rounded-full shrink-0" />
                  <span>Dirty (Clean req): <strong className="text-rose-600">{dirtyRoomsCount} Rooms</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-zinc-800 rounded-full shrink-0" />
                  <span>Blocked: <strong className="text-zinc-600">{blockedRoomsCount} Rooms</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-amber-500 rounded-full shrink-0" />
                  <span>Reserved: <strong>{reservedRoomsCount} Rooms</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-amber-250 rounded-full shrink-0" />
                  <span>Maintenance: <strong>{maintenanceRoomsCount} Rooms</strong></span>
                </div>
              </div>
            </div>
          </div>

          <div className="border-t border-luxury-brown-100 pt-3.5 mt-2 flex justify-between gap-2">
            <button
              onClick={() => setActiveTab('rooms')}
              className="flex-1 py-1.5 bg-luxury-beige-100 hover:bg-luxury-gold-200 text-luxury-brown-900 rounded-lg text-xs font-serif font-semibold text-center transition-all"
            >
              Rooms Inventory Matrix
            </button>
            <button
              onClick={() => setActiveTab('todayBookings')}
              className="flex-1 py-1.5 bg-luxury-brown-950 hover:bg-luxury-brown-850 text-white rounded-lg text-xs font-serif font-semibold text-center transition-all"
            >
              Arrivals Desk
            </button>
          </div>
        </div>
      </div>
{/* Revenue trend visualization */}
<div className="bg-white border border-luxury-brown-200/50 rounded-2xl p-5 shadow-xs">
        <div className="flex items-center justify-between border-b border-luxury-brown-100 pb-3 mb-4">
          <div>
            <h3 className="text-sm font-serif font-semibold text-luxury-brown-900">Yield revenue pipeline</h3>
            <p className="text-xs text-luxury-brown-500 font-mono text-[10px]">Reference timeframe: {chartTimeframe === 'week' ? 'Past 7 Days' : 'Historic Months'}</p>
          </div>
          <div className="flex gap-1 bg-luxury-beige-50 p-1 rounded-lg">
            <button
              onClick={() => setChartTimeframe('week')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                chartTimeframe === 'week' ? 'bg-luxury-brown-950 text-white shadow-xs' : 'text-luxury-brown-600'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setChartTimeframe('month')}
              className={`px-3 py-1 text-xs font-semibold rounded-md transition-all ${
                chartTimeframe === 'month' ? 'bg-luxury-brown-950 text-white shadow-xs' : 'text-luxury-brown-600'
              }`}
            >
              Month-wise
            </button>
          </div>
        </div>

        {/* Custom graphic bars */}
        <div className="h-44 flex items-end justify-between px-3 pt-6 border-b border-luxury-brown-100 pb-1">
          {activeChartData.map((d, i) => {
            const hPerc = Math.min(100, Math.max(8, Math.round((d.amount / maxAmount) * 100)));
            return (
              <div key={i} className="flex flex-col items-center flex-1 group relative">
                <span className="opacity-0 group-hover:opacity-100 absolute -top-8 bg-luxury-brown-900 text-luxury-gold-300 text-[10px] px-1.5 py-0.5 rounded font-mono transition-opacity z-10 whitespace-nowrap shadow-md">
                  ₹{Number(d.amount || 0).toLocaleString()}
                </span>
                <div className="w-6 md:w-10 bg-luxury-beige-100 hover:bg-luxury-gold-200 rounded-t h-32 flex items-end overflow-hidden">
                  <div 
                    className="w-full bg-[color:var(--ds-accent-2,#C5A059)] group-hover:bg-luxury-gold-400 origin-bottom transition-all"
                    style={{ height: `${hPerc}%` }}
                  />
                </div>
                <span className="text-[10px] font-mono text-luxury-brown-500 mt-2 block">{d.label}</span>
              </div>
            );
          })}
        </div>
      </div>
{/* 8. SARAI COMPLIANCE REPORT MODAL */}
    </>
  );
};
