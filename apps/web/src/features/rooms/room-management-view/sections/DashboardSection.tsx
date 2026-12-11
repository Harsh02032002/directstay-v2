import React from 'react';
import { Plus, Edit2, Trash2, Search, Bed, Calendar, Layers, PieChart, BarChart3, Eye, QrCode } from 'lucide-react';
import BuildingFloorView from '../../BuildingFloorView';
import { normalizeCategory } from '../../../../shared/lib/roomCategory';
import { useRoomManagementView } from '../context';

export const DashboardSection: React.FC = () => {
  const {
    rooms,
    onUpdateRooms,
    hotelSettings,
    onAddAuditLog,
    activeSubTab,
    setActiveSubTab,
    setQrModalRoom,
    setViewRoomDetails,
    search,
    setSearch,
    knownFloorOptions,
    handlePersistCustomFloors,
    activeHotelId,
    categories,
    setSelectedRoomForStatus,
    isRestrictedRole,
    canDeleteRoom,
    handleEditRoomClick,
    handleAddRoomClick,
    handleDeleteRoom,
    totalRooms,
    availableRooms,
    occupiedRooms,
    reservedRooms,
    dirtyRooms,
    outOfOrderRooms,
    outOfServiceRooms,
    occupancyPercent,
    filteredRooms,
    roomCategories,
    getStatusBadge,
  } = useRoomManagementView();
  return (
    <>
{(activeSubTab === 'dashboard' || (!['categories', 'availability', 'amenities', 'status', 'settings', 'blockAssets', 'priceHistory', 'buildingFloor'].includes(activeSubTab))) && (
        <div className="space-y-6">
          {/* Summary Metric Cards */}
          <div className="ds-mobile-kpi-row grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
            <div className="bg-white border border-luxury-brown-200/60 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-luxury-brown-400 block">Total Rooms</span>
              <span className="text-2xl font-serif font-black text-luxury-brown-950">{totalRooms}</span>
              <span className="text-[9px] text-luxury-brown-500 block">100% Capacity</span>
            </div>

            <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-emerald-700 block">Available</span>
              <span className="text-2xl font-serif font-black text-emerald-900">{availableRooms}</span>
              <span className="text-[9px] text-emerald-700 block font-bold">Ready to Rent</span>
            </div>

            <div className="bg-rose-50/60 border border-rose-200 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-rose-700 block">Occupied</span>
              <span className="text-2xl font-serif font-black text-rose-900">{occupiedRooms}</span>
              <span className="text-[9px] text-rose-700 block font-bold">In-House Guests</span>
            </div>

            <div className="bg-blue-50/60 border border-blue-200 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-blue-700 block">Reserved</span>
              <span className="text-2xl font-serif font-black text-blue-900">{reservedRooms}</span>
              <span className="text-[9px] text-blue-700 block font-bold">Advance Booking</span>
            </div>

            <div className="bg-amber-50/60 border border-amber-300 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-amber-800 block">Dirty</span>
              <span className="text-2xl font-serif font-black text-amber-950">{dirtyRooms}</span>
              <span className="text-[9px] text-amber-800 block font-bold">Needs Cleaning</span>
            </div>

            <div className="bg-red-50/60 border border-red-200 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-red-800 block">Out of Order</span>
              <span className="text-2xl font-serif font-black text-red-950">{outOfOrderRooms}</span>
              <span className="text-[9px] text-red-700 block font-bold">Maintenance / Blocked</span>
            </div>

            <div className="bg-gray-100/60 border border-gray-300 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-gray-700 block">Out of Service</span>
              <span className="text-2xl font-serif font-black text-gray-950">{outOfServiceRooms}</span>
              <span className="text-[9px] text-gray-600 block">Temporarily Closed</span>
            </div>

            <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 shadow-xs text-center space-y-1">
              <span className="text-[10px] uppercase font-mono font-bold text-[#9B7625] block">Occupancy %</span>
              <span className="text-2xl font-serif font-black text-[color:var(--ds-accent,#C49A3A)]">{occupancyPercent}%</span>
              <span className="text-[9px] text-amber-800 block font-bold">Live Yield Rate</span>
            </div>
          </div>

          {/* Room Category Yield Breakdown & Status Visual Distribution */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white border border-luxury-brown-200/60 rounded-2xl p-5 shadow-xs space-y-4">
              <div className="flex justify-between items-center border-b border-luxury-brown-100 pb-3">
                <div>
                  <h3 className="font-serif font-bold text-luxury-brown-950 text-base flex items-center gap-2">
                    <BarChart3 className="w-5 h-5 text-luxury-gold-600" /> Room Categories & Yield Distribution
                  </h3>
                  <p className="text-xs text-luxury-brown-500">Breakdown of inventory, rate cards, occupied count & occupancy rate per category</p>
                </div>
                <button
                  onClick={() => setActiveSubTab('categories')}
                  className="px-3 py-1.5 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-900 text-xs font-bold rounded-lg transition-colors border border-luxury-brown-200"
                >
                  Manage Categories →
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-luxury-beige-100/70 border-b border-luxury-brown-200 text-luxury-brown-800 font-serif font-bold">
                      <th className="p-3">Category Name</th>
                      <th className="p-3">Total Units</th>
                      <th className="p-3">Available</th>
                      <th className="p-3">Occupied</th>
                      <th className="p-3">Base Tariff</th>
                      <th className="p-3 text-right">Occupancy %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-luxury-brown-100">
                    {categories.map(cat => {
                      const catTarget = String(cat.name || '').trim().toLowerCase();
                      const catRooms = rooms.filter(r => String(r.category || '').trim().toLowerCase() === catTarget);
                      const catTotal = catRooms.length;
                      const catAvail = catRooms.filter(r => r.status === 'Available').length;
                      const catOcc = catRooms.filter(r => r.status === 'Occupied').length;
                      const catPct = catTotal > 0 ? Math.round((catOcc / catTotal) * 100) : 0;

                      return (
                        <tr key={cat.name} className="hover:bg-luxury-beige-50/50 font-mono">
                          <td className="p-3 font-serif font-bold text-luxury-brown-950 text-sm">{cat.name}</td>
                          <td className="p-3 font-bold text-luxury-brown-900">{catTotal}</td>
                          <td className="p-3 text-emerald-700 font-bold">{catAvail}</td>
                          <td className="p-3 text-rose-700 font-bold">{catOcc}</td>
                          <td className="p-3 font-bold text-luxury-gold-700">₹{Number(cat.rate || 0).toLocaleString()}</td>
                          <td className="p-3 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <div className="w-16 bg-gray-200 rounded-full h-2 overflow-hidden">
                                <div className="bg-luxury-gold-500 h-2 rounded-full" style={{ width: `${catPct}%` }} />
                              </div>
                              <span className="font-bold text-luxury-brown-950 text-[11px] min-w-[32px]">{catPct}%</span>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Quick Actions & Status Visuals */}
            <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-5 shadow-xs space-y-4">
              <h3 className="font-serif font-bold text-luxury-brown-950 text-base flex items-center gap-2 border-b border-luxury-brown-100 pb-3">
                <PieChart className="w-5 h-5 text-luxury-gold-600" /> Operational Overview
              </h3>

              <div className="space-y-3 text-xs">
                <div>
                  <div className="flex justify-between text-[11px] font-mono font-bold mb-1">
                    <span className="text-emerald-800">Available ({availableRooms})</span>
                    <span className="text-luxury-brown-600">{totalRooms > 0 ? Math.round((availableRooms / totalRooms) * 100) : 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div className="bg-emerald-500 h-2.5 rounded-full" style={{ width: `${totalRooms > 0 ? (availableRooms / totalRooms) * 100 : 0}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono font-bold mb-1">
                    <span className="text-rose-800">Occupied ({occupiedRooms})</span>
                    <span className="text-luxury-brown-600">{totalRooms > 0 ? Math.round((occupiedRooms / totalRooms) * 100) : 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div className="bg-rose-500 h-2.5 rounded-full" style={{ width: `${totalRooms > 0 ? (occupiedRooms / totalRooms) * 100 : 0}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono font-bold mb-1">
                    <span className="text-amber-800">Dirty / Housekeeping ({dirtyRooms})</span>
                    <span className="text-luxury-brown-600">{totalRooms > 0 ? Math.round((dirtyRooms / totalRooms) * 100) : 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div className="bg-amber-500 h-2.5 rounded-full" style={{ width: `${totalRooms > 0 ? (dirtyRooms / totalRooms) * 100 : 0}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] font-mono font-bold mb-1">
                    <span className="text-red-800">Out of Order / Blocked ({outOfOrderRooms})</span>
                    <span className="text-luxury-brown-600">{totalRooms > 0 ? Math.round((outOfOrderRooms / totalRooms) * 100) : 0}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div className="bg-red-500 h-2.5 rounded-full" style={{ width: `${totalRooms > 0 ? (outOfOrderRooms / totalRooms) * 100 : 0}%` }} />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-luxury-brown-100 space-y-2">
                <span className="text-[10px] font-mono uppercase font-bold text-luxury-brown-500 block">Quick Navigation</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setActiveSubTab('availability')}
                    className="p-2.5 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5 text-luxury-gold-600" /> Availability Matrix
                  </button>
                  <button
                    onClick={() => setActiveSubTab('status')}
                    className="p-2.5 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Layers className="w-3.5 h-3.5 text-luxury-gold-400" /> Status Board
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* All Registered Hotel Rooms Directory on Dashboard */}
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 border-b border-luxury-brown-100 pb-3">
              <div>
                <h3 className="font-serif font-bold text-luxury-brown-950 text-base flex items-center gap-2">
                  <Bed className="w-5 h-5 text-luxury-gold-600" /> Registered Hotel Rooms Registry ({filteredRooms.length})
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Manage individual room entities, tariffs, extra person charges, housekeeping statuses & QR codes
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-luxury-brown-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search Room # or Category..."
                    className="pl-8 pr-3 py-1.5 bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl text-xs text-luxury-brown-900 focus:outline-none"
                  />
                </div>
                {!isRestrictedRole && (
                  <button
                    onClick={handleAddRoomClick}
                    className="px-3.5 py-1.5 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-white font-bold text-xs rounded-xl flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Room
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-6">
              {filteredRooms.length === 0 ? (
                <div className="py-12 text-center text-xs text-luxury-brown-400 bg-luxury-beige-50 rounded-2xl">
                  No rooms match the search or filter criteria.
                </div>
              ) : (
                roomCategories.map((catName) => {
                  const catRooms = filteredRooms
                    .filter((r) => normalizeCategory(r.category) === catName)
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
                        <div className="text-[11px] sm:text-xs text-slate-600 flex items-center gap-1">
                          <span className="text-slate-400 font-medium">Base Tariff:</span>
                          <strong className="text-[color:var(--ds-primary,#17120F)] font-bold font-mono">₹{Number(catRooms[0]?.rate || 2000).toLocaleString('en-IN')}</strong>
                          <span className="text-slate-400">/ night</span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                        {catRooms.map((room) => (
                <div
                  key={room.id}
                  className="bg-white border border-luxury-brown-200 rounded-2xl p-4 shadow-xs space-y-3 hover:border-luxury-gold-500 transition-all"
                >
                  {room.images?.[0] && (
                    <div className="h-32 w-full rounded-xl overflow-hidden border border-luxury-brown-100">
                      <img
                        src={room.images[0]}
                        alt={`Room ${room.number}`}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-serif font-bold text-luxury-brown-950 text-base">
                        Room {room.number}
                      </h4>
                      <span className="text-[10px] uppercase font-mono text-luxury-brown-500">
                        {room.category} • {room.floor || '1st Floor'}
                      </span>
                    </div>
                    <span
                      className={`text-[9px] font-mono font-bold px-2.5 py-1 border rounded-full uppercase tracking-wide ${getStatusBadge(
                        room.status
                      )}`}
                    >
                      {room.status}
                    </span>
                  </div>

                  <div className="bg-luxury-beige-50 p-2.5 rounded-xl text-xs space-y-1 border border-luxury-brown-100">
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">TARIFF:</span>
                      <strong className="text-luxury-gold-700">
                        ₹{Number(room.rate || 0).toLocaleString()}/N
                      </strong>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">BED TYPE:</span>
                      <strong className="text-luxury-brown-800">
                        {room.bedType || 'King Size Bed'}
                      </strong>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">OCCUPANCY:</span>
                      <strong className="text-luxury-brown-800">
                        {room.baseOccupancy || 2} Base / {room.maxOccupancy || 3} Max
                      </strong>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">CLEANING:</span>
                      <strong
                        className={
                          room.cleaningStatus === 'Clean'
                            ? 'text-emerald-700'
                            : 'text-amber-700'
                        }
                      >
                        {room.cleaningStatus || 'Clean'}
                      </strong>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">EXTRA BED:</span>
                      <strong className={room.allowExtraBed !== false ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                        {room.allowExtraBed !== false ? '✓ Possible' : '✕ Not Allowed'}
                      </strong>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        onClick={() => setViewRoomDetails(room)}
                        className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        title="View Room & Guest Details"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-600 shrink-0" /> View
                      </button>
                      {!isRestrictedRole ? (
                        <button
                          onClick={() => setSelectedRoomForStatus(room)}
                          className="py-1.5 px-2 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                          title="Change Room Operational Status"
                        >
                          <Edit2 className="w-3.5 h-3.5 shrink-0" /> Status
                        </button>
                      ) : (
                        <div />
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => setQrModalRoom(room)}
                        className="flex-1 py-1 px-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                        title="Room QR Code for Direct Guest Booking / Room Service"
                      >
                        <QrCode className="w-3.5 h-3.5 text-amber-700 shrink-0" /> QR
                      </button>
                      {!isRestrictedRole && (
                        <button
                          onClick={() => handleEditRoomClick(room)}
                          className="flex-1 py-1 px-2 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-900 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                          title="Edit Room Details & Photo"
                        >
                          Edit
                        </button>
                      )}
                      {canDeleteRoom && (
                        <button
                          onClick={() => handleDeleteRoom(room.id, room.number)}
                          className="p-1 px-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl transition-colors flex items-center justify-center cursor-pointer"
                          title="Delete Room"
                        >
                          <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
{/* --- SUB-TAB: BUILDING & FLOOR ARCHITECTURE SETUP --- */}
{activeSubTab === 'buildingFloor' && (
        <BuildingFloorView
          rooms={rooms}
          onUpdateRooms={onUpdateRooms}
          hotelName={hotelSettings?.name}
          hotelId={activeHotelId}
          customFloorLabels={knownFloorOptions}
          onUpdateCustomFloors={handlePersistCustomFloors}
          categories={categories.map(c => ({ name: c.name, rate: c.rate }))}
          onAddAuditLog={onAddAuditLog}
        />
      )}
{/* --- SUB-TAB 2: ROOM CATEGORIES / TYPES --- */}
    </>
  );
};
