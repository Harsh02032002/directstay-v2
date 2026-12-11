import React from 'react';
import { Sparkles, CheckCircle2, AlertCircle, Clock, Layers, ShoppingBag, HelpCircle, FileText, Settings, Search, Check, X, Shield, ChevronRight, BarChart3 } from 'lucide-react';
import { normalizeCategory } from '../shared';
import { useHousekeepingView } from '../context';

export const DashboardSection: React.FC = () => {
  const {
    rooms,
    laundryOrders,
    activeTab,
    setActiveTab,
    roomFilter,
    setRoomFilter,
    searchTerm,
    setSearchTerm,
    setSelectedRoomForInspection,
    availableStaffList,
    getRoomHkStatus,
    dirtyRoomsCount,
    cleanRoomsCount,
    readyRoomsCount,
    underCleaningCount,
    outOfOrderRoomsCount,
    totalLaundryOrders,
    pendingDeliveryOrders,
    handleChangeRoomHkStatus,
    handleAssignStaff,
    handleMarkRoomReady,
    handleOpenChecklist,
    filteredRooms,
    hkCategories,
  } = useHousekeepingView();
  return (
    <>
{/* Header & Sub-Nav */}
<div className="bg-white rounded-2xl p-6 border border-luxury-brown-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="w-7 h-7 text-luxury-gold-600" />
            <h1 className="font-serif font-bold text-2xl text-luxury-brown-950">Housekeeping & Laundry Module</h1>
          </div>
          <p className="text-xs text-luxury-brown-600 mt-1">
            Complete operational command center for room hygiene, laundry order workflows, linen inventories & lost property registers.
          </p>
        </div>

        {/* 6 Core Tabs as requested */}
        <div className="flex flex-wrap items-center gap-1.5 bg-luxury-beige-50 p-1.5 rounded-xl border border-luxury-brown-100">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'dashboard' ? 'bg-luxury-brown-950 text-white shadow-sm' : 'text-luxury-brown-700 hover:bg-white'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-luxury-gold-400" /> Dashboard
          </button>
          <button
            onClick={() => setActiveTab('room_cleaning')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'room_cleaning' ? 'bg-luxury-brown-950 text-white shadow-sm' : 'text-luxury-brown-700 hover:bg-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-luxury-gold-400" /> Room Cleaning
          </button>
          <button
            onClick={() => setActiveTab('laundry')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'laundry' ? 'bg-luxury-brown-950 text-white shadow-sm' : 'text-luxury-brown-700 hover:bg-white'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5 text-luxury-gold-400" /> Laundry
          </button>
          <button
            onClick={() => setActiveTab('lost_found')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'lost_found' ? 'bg-luxury-brown-950 text-white shadow-sm' : 'text-luxury-brown-700 hover:bg-white'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 text-luxury-gold-400" /> Lost & Found
          </button>
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'reports' ? 'bg-luxury-brown-950 text-white shadow-sm' : 'text-luxury-brown-700 hover:bg-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-luxury-gold-400" /> Reports
          </button>
          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
              activeTab === 'settings' ? 'bg-luxury-brown-950 text-white shadow-sm' : 'text-luxury-brown-700 hover:bg-white'
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-luxury-gold-400" /> Settings
          </button>
        </div>
      </div>
{/* ========================================================================= */}
{/* 1. DASHBOARD TAB */}
{/* ========================================================================= */}
{activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Summary Stat Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div 
              onClick={() => { setActiveTab('room_cleaning'); setRoomFilter('Dirty'); }}
              className="bg-white p-4 rounded-xl border border-amber-200 shadow-xs cursor-pointer hover:border-amber-400 transition group"
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-amber-800 uppercase tracking-wider">Dirty Rooms</span>
                <AlertCircle className="w-4 h-4 text-amber-600 group-hover:scale-110 transition" />
              </div>
              <p className="text-2xl font-serif font-black text-amber-950 mt-2">{dirtyRoomsCount}</p>
              <span className="text-[10px] text-amber-700 block mt-1 font-medium">Needs instant cleaning</span>
            </div>

            <div 
              onClick={() => { setActiveTab('room_cleaning'); setRoomFilter('Clean'); }}
              className="bg-white p-4 rounded-xl border border-emerald-200 shadow-xs cursor-pointer hover:border-emerald-400 transition group"
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">Clean Rooms</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-600 group-hover:scale-110 transition" />
              </div>
              <p className="text-2xl font-serif font-black text-emerald-950 mt-2">{cleanRoomsCount}</p>
              <span className="text-[10px] text-emerald-700 block mt-1 font-medium">Sanitized & ready</span>
            </div>

            <div 
              onClick={() => { setActiveTab('room_cleaning'); setRoomFilter('Clean'); }}
              className="bg-white p-4 rounded-xl border border-luxury-gold-300 shadow-xs cursor-pointer hover:border-luxury-gold-500 transition group"
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-luxury-gold-800 uppercase tracking-wider">Ready Rooms</span>
                <Sparkles className="w-4 h-4 text-luxury-gold-600 group-hover:scale-110 transition" />
              </div>
              <p className="text-2xl font-serif font-black text-luxury-brown-950 mt-2">{readyRoomsCount}</p>
              <span className="text-[10px] text-luxury-gold-700 block mt-1 font-medium">Available for check-in</span>
            </div>

            <div 
              onClick={() => { setActiveTab('room_cleaning'); setRoomFilter('Inspecting'); }}
              className="bg-white p-4 rounded-xl border border-blue-200 shadow-xs cursor-pointer hover:border-blue-400 transition group"
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-blue-800 uppercase tracking-wider">Inspecting</span>
                <Clock className="w-4 h-4 text-blue-600 group-hover:scale-110 transition" />
              </div>
              <p className="text-2xl font-serif font-black text-blue-950 mt-2">{underCleaningCount}</p>
              <span className="text-[10px] text-blue-700 block mt-1 font-medium">In progress / inspection</span>
            </div>

            <div 
              onClick={() => { setActiveTab('room_cleaning'); setRoomFilter('Out of Order'); }}
              className="bg-white p-4 rounded-xl border border-rose-200 shadow-xs cursor-pointer hover:border-rose-400 transition group"
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-rose-800 uppercase tracking-wider">Out of Order</span>
                <X className="w-4 h-4 text-rose-600 group-hover:scale-110 transition" />
              </div>
              <p className="text-2xl font-serif font-black text-rose-950 mt-2">{outOfOrderRoomsCount}</p>
              <span className="text-[10px] text-rose-700 block mt-1 font-medium">Under maintenance / blocked</span>
            </div>

            <div 
              onClick={() => setActiveTab('laundry')}
              className="bg-white p-4 rounded-xl border border-purple-200 shadow-xs cursor-pointer hover:border-purple-400 transition group"
            >
              <div className="flex justify-between items-start">
                <span className="text-xs font-bold text-purple-800 uppercase tracking-wider">Laundry Summary</span>
                <ShoppingBag className="w-4 h-4 text-purple-600 group-hover:scale-110 transition" />
              </div>
              <p className="text-2xl font-serif font-black text-purple-950 mt-2">{totalLaundryOrders}</p>
              <span className="text-[10px] text-purple-700 block mt-1 font-medium">{pendingDeliveryOrders} orders pending</span>
            </div>
          </div>

          {/* Quick Operational Board & Recent Jobs */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-luxury-brown-100 shadow-sm space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-serif font-bold text-lg text-luxury-brown-950 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-luxury-gold-600" /> Live Room Status Overview
                </h3>
                <button onClick={() => setActiveTab('room_cleaning')} className="text-xs font-bold text-luxury-gold-700 hover:underline flex items-center gap-1">
                  View full cleaning matrix <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {rooms.slice(0, 8).map(room => {
                  const hkStatus = getRoomHkStatus(room);
                  return (
                    <div
                      key={room.id}
                      onClick={() => { setActiveTab('room_cleaning'); }}
                      className={`p-3 rounded-xl border cursor-pointer transition ${
                        hkStatus === 'Dirty' ? 'bg-amber-50/50 border-amber-300 hover:bg-amber-100/50' :
                        hkStatus === 'Inspecting' ? 'bg-blue-50/50 border-blue-300 hover:bg-blue-100/50' :
                        hkStatus === 'Out of Order' ? 'bg-rose-50/50 border-rose-300 hover:bg-rose-100/50' :
                        'bg-emerald-50/50 border-emerald-300 hover:bg-emerald-100/50'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-serif font-bold text-base text-luxury-brown-950">#{room.number}</span>
                        <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                          hkStatus === 'Dirty' ? 'bg-amber-500 text-white' :
                          hkStatus === 'Inspecting' ? 'bg-blue-600 text-white' :
                          hkStatus === 'Out of Order' ? 'bg-rose-600 text-white' :
                          'bg-emerald-500 text-white'
                        }`}>
                          {hkStatus}
                        </span>
                      </div>
                      <p className="text-[11px] text-luxury-brown-600 font-medium truncate mt-1">{room.category || room.type}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Active Laundry / Lost & Found Preview */}
            <div className="bg-white rounded-2xl p-6 border border-luxury-brown-100 shadow-sm space-y-4">
              <h3 className="font-serif font-bold text-lg text-luxury-brown-950 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-purple-600" /> Active Laundry Pipeline
              </h3>
              <div className="space-y-2.5">
                {laundryOrders.slice(0, 4).map(order => (
                  <div key={order.id} className="p-3 rounded-xl bg-luxury-beige-50/50 border border-luxury-brown-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-luxury-brown-950">
                        {order.orderNumber} ({order.roomNumber ? `Room #${order.roomNumber}` : 'Hotel Linen'})
                      </p>
                      <p className="text-[11px] text-luxury-brown-600 font-medium">{order.items.length} items • ₹{order.totalAmount}</p>
                    </div>
                    <span className="text-[10px] px-2 py-1 bg-purple-100 text-purple-800 font-bold rounded-lg">
                      {order.deliveryStatus}
                    </span>
                  </div>
                ))}
                {laundryOrders.length === 0 && (
                  <p className="text-xs text-luxury-brown-500 italic py-4 text-center">No active laundry orders.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
{/* ========================================================================= */}
{/* 2. ROOM CLEANING TAB */}
{/* ========================================================================= */}
{activeTab === 'room_cleaning' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl p-5 border border-luxury-brown-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'ALL', label: `All Rooms (${rooms.length})` },
                { id: 'Dirty', label: `Dirty (${dirtyRoomsCount})` },
                { id: 'Clean', label: `Clean (${cleanRoomsCount})` },
                { id: 'Inspecting', label: `Inspecting (${underCleaningCount})` },
                { id: 'Out of Order', label: `Out of Order (${outOfOrderRoomsCount})` },
              ] as const).map(f => (
                <button
                  key={f.id}
                  onClick={() => setRoomFilter(f.id)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    roomFilter === f.id ? 'bg-luxury-gold-500 text-luxury-brown-950 shadow-xs' : 'bg-luxury-beige-100 text-luxury-brown-700 hover:bg-luxury-beige-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-64">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-luxury-brown-400" />
              <input
                type="text"
                placeholder="Search Room Number or Type..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-luxury-beige-50/50 border border-luxury-brown-200 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-luxury-gold-500"
              />
            </div>
          </div>

          <div className="space-y-6">
            {filteredRooms.length === 0 ? (
              <div className="py-12 text-center text-xs text-luxury-brown-400 bg-luxury-beige-50 rounded-2xl">
                No rooms match the selected floor or status.
              </div>
            ) : (
              hkCategories.map((catName) => {
                const catRooms = filteredRooms
                  .filter((r) => normalizeCategory(r.category || (r as any).type) === catName)
                  .sort((a, b) => {
                    const numA = parseInt(String(a.number).replace(/\D/g, ''), 10) || 0;
                    const numB = parseInt(String(b.number).replace(/\D/g, ''), 10) || 0;
                    return numA - numB;
                  });

                if (catRooms.length === 0) return null;

                return (
                  <div key={catName} className="space-y-3">
                    <div className="flex items-center justify-between bg-gradient-to-r from-[#FAF6EE] to-white border border-[#E8DEC8] px-3.5 py-2 rounded-xl shadow-2xs">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] shadow-xs" />
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] via-[color:var(--ds-accent,#CEA346)] to-[color:var(--ds-accent,#BE9032)] text-[color:var(--ds-primary,#17120F)] font-black text-xs sm:text-sm uppercase tracking-wider shadow-xs border border-[color:var(--ds-accent,#C49A3A)]/40">
                          {catName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white text-[#3E5068] border border-[#E2D6BE]">
                          {catRooms.length} {catRooms.length === 1 ? 'room' : 'rooms'}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                      {catRooms.map(room => {
              const hkStatus = getRoomHkStatus(room);
              const displayRate = room.rate ?? (room as any).price ?? 0;

              return (
                <div key={room.id} className="bg-white rounded-2xl border border-luxury-brown-100 shadow-sm p-4 space-y-3.5 flex flex-col justify-between">
                  <div>
                    <div className="flex justify-between items-start">
                      <div>
                        <span className="font-serif font-black text-xl text-luxury-brown-950">#{room.number}</span>
                        <span className="text-xs text-luxury-brown-500 font-medium block">{room.category || room.type || 'Standard'} • {room.floor || 'Floor 1'}</span>
                      </div>
                      <span className={`text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
                        hkStatus === 'Dirty' ? 'bg-amber-500 text-white' :
                        hkStatus === 'Inspecting' ? 'bg-blue-600 text-white' :
                        hkStatus === 'Out of Order' ? 'bg-rose-600 text-white' :
                        'bg-emerald-500 text-white'
                      }`}>
                        {hkStatus}
                      </span>
                    </div>

                    <div className="mt-3 pt-3 border-t border-luxury-brown-100/60 flex justify-between text-xs text-luxury-brown-700">
                      <span>Occupancy: <strong className="text-luxury-brown-950">{room.status === 'Occupied' ? 'Occupied' : room.status === 'Reserved' ? 'Reserved' : 'Vacant'}</strong></span>
                      <span>Rate: <strong className="text-luxury-gold-700">₹{Number(displayRate).toLocaleString()}</strong></span>
                    </div>
                  </div>

                  {/* Direct 4-State Housekeeping Status Switcher: Clean | Dirty | Inspecting | Out of Order */}
                  <div className="pt-2 border-t border-luxury-brown-100/60 space-y-1.5">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-luxury-brown-500 font-bold block">
                      Change Room Status:
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleChangeRoomHkStatus(room.number, 'Clean')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border ${
                          hkStatus === 'Clean'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                        }`}
                      >
                        <CheckCircle2 className="w-3 h-3" /> Clean
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeRoomHkStatus(room.number, 'Dirty')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border ${
                          hkStatus === 'Dirty'
                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                            : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                        }`}
                      >
                        <AlertCircle className="w-3 h-3" /> Dirty
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeRoomHkStatus(room.number, 'Inspecting')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border ${
                          hkStatus === 'Inspecting'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100'
                        }`}
                      >
                        <Shield className="w-3 h-3" /> Inspect
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeRoomHkStatus(room.number, 'Out of Order')}
                        className={`px-2 py-1.5 rounded-lg text-[10px] font-bold transition flex items-center justify-center gap-1 cursor-pointer border ${
                          hkStatus === 'Out of Order'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
                        }`}
                      >
                        <X className="w-3 h-3" /> Out of Order
                      </button>
                    </div>
                  </div>

                  {/* Operational Action Buttons */}
                  <div className="space-y-2 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleOpenChecklist(room)}
                        className="px-2.5 py-1.5 bg-luxury-brown-950 text-white hover:bg-luxury-brown-800 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5 text-luxury-gold-400" /> Checklist
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedRoomForInspection(room)}
                        className="px-2.5 py-1.5 bg-luxury-beige-100 text-luxury-brown-900 hover:bg-luxury-beige-200 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                      >
                        <Shield className="w-3.5 h-3.5 text-blue-600" /> Supervisor Log
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-1.5">
                      <select
                        onChange={(e) => { if (e.target.value) handleAssignStaff(room.number, e.target.value); }}
                        defaultValue=""
                        className="w-2/3 py-1 px-2 text-[10px] bg-luxury-beige-50 border border-luxury-brown-200 rounded-lg text-luxury-brown-800 font-medium focus:outline-none"
                      >
                        <option value="" disabled>Assign Staff...</option>
                        {availableStaffList.map(s => (
                          <option key={s.id} value={s.name}>{s.name} ({s.designation})</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleMarkRoomReady(room.number)}
                        title="Mark Room Clean & Ready"
                        className="w-1/3 py-1 bg-emerald-600 text-white hover:bg-emerald-700 rounded-lg text-[10px] font-bold transition text-center cursor-pointer"
                      >
                        Ready ✓
                      </button>
                    </div>
                  </div>
                </div>
              );
})}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
{/* ========================================================================= */}
{/* 3. LAUNDRY TAB */}
{/* ========================================================================= */}
    </>
  );
};
