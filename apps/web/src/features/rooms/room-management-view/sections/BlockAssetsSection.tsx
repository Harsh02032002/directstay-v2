import React from 'react';
import { Edit2, Trash2, CheckCircle2, Lock, Layers, Eye, QrCode } from 'lucide-react';
import { useRoomManagementView } from '../context';

export const BlockAssetsSection: React.FC = () => {
  const {
    rooms,
    activeSubTab,
    setQrModalRoom,
    setViewRoomDetails,
    statusFilter,
    setStatusFilter,
    floorFilter,
    setFloorFilter,
    blockedViewFilter,
    setBlockedViewFilter,
    knownFloorOptions,
    setSelectedRoomForStatus,
    isRestrictedRole,
    handleEditRoomClick,
    handleDeleteRoom,
    filteredRooms,
    blockedAndOccupiedRooms,
    getStatusBadge,
  } = useRoomManagementView();
  return (
    <>
{activeSubTab === 'blockAssets' && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-luxury-gold-600" /> Blocked &amp; Occupied Rooms
                </h3>
                <p className="text-xs text-luxury-brown-500">
                  Displaying only truly <strong>Blocked</strong> and <strong>Occupied</strong> rooms. Available, Clean, Dirty, Inspection, and Maintenance rooms are excluded.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl p-1 text-xs font-bold">
                  {(
                    [
                      { id: 'all_blocked_occupied', label: `All (${rooms.filter(r => r.status === 'Blocked' || r.status === 'Occupied').length})` },
                      { id: 'Blocked', label: `Blocked (${rooms.filter(r => r.status === 'Blocked').length})` },
                      { id: 'Occupied', label: `Occupied (${rooms.filter(r => r.status === 'Occupied').length})` },
                    ] as const
                  ).map(opt => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setBlockedViewFilter(opt.id)}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        blockedViewFilter === opt.id
                          ? 'bg-luxury-brown-950 text-luxury-gold-400 shadow-xs'
                          : 'text-luxury-brown-600 hover:text-luxury-brown-950'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <select
                  value={floorFilter}
                  onChange={e => setFloorFilter(e.target.value)}
                  className="bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl px-3 py-2 text-xs text-luxury-brown-900 font-serif"
                >
                  <option value="All">All Floors</option>
                  {knownFloorOptions.map(fl => (
                    <option key={fl} value={fl}>{fl}</option>
                  ))}
                </select>
              </div>
            </div>

            {blockedAndOccupiedRooms.length === 0 ? (
              <div className="p-10 text-center rounded-2xl bg-luxury-beige-50/50 border border-dashed border-luxury-brown-200 space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
                <p className="text-sm font-serif font-bold text-luxury-brown-900">
                  No Blocked or Occupied Rooms Match This Filter
                </p>
                <p className="text-xs text-luxury-brown-500">
                  Rooms marked Available, Clean, Dirty, Maintenance, or Inspection are intentionally hidden from Blocked Rooms.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {blockedAndOccupiedRooms.map(room => (
                  <div
                    key={room.id}
                    className={`bg-white border rounded-2xl p-4 shadow-xs space-y-3 transition-all ${
                      room.status === 'Blocked' ? 'border-zinc-400 hover:border-zinc-700' : 'border-rose-200 hover:border-rose-400'
                    }`}
                  >
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-serif font-bold text-luxury-brown-950 text-base">Room {room.number}</h4>
                        <span className="text-[10px] uppercase font-mono text-luxury-brown-500">
                          {room.category} • {room.floor || '1st Floor'}
                        </span>
                      </div>
                      <span className={`text-[9px] font-mono font-bold px-2.5 py-1 border rounded-full uppercase tracking-wide ${getStatusBadge(room.status)}`}>
                        {room.status}
                      </span>
                    </div>

                    <div className="bg-luxury-beige-50 p-2.5 rounded-xl text-xs space-y-1 border border-luxury-brown-100">
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-luxury-brown-500">TARIFF:</span>
                        <strong className="text-luxury-gold-700">₹{Number(room.rate || 0).toLocaleString()}/N</strong>
                      </div>
                      <div className="flex justify-between text-[10px] font-mono">
                        <span className="text-luxury-brown-500">HOUSEKEEPING:</span>
                        <strong className={room.cleaningStatus === 'Clean' ? 'text-emerald-700' : 'text-amber-700'}>
                          {room.cleaningStatus || 'Clean'}
                        </strong>
                      </div>
                      {room.outOfOrderReason && (
                        <div className="text-[10px] text-rose-800 font-mono italic pt-1 border-t border-luxury-brown-100">
                          Reason: {room.outOfOrderReason}
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <button
                        onClick={() => setViewRoomDetails(room)}
                        className="py-1.5 px-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-slate-600 shrink-0" /> View
                      </button>
                      <button
                        onClick={() => setSelectedRoomForStatus(room)}
                        className="py-1.5 px-2 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5 shrink-0" /> {room.status === 'Blocked' ? 'Unblock' : 'Status'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
{/* --- SUB-TAB 6B: ROOM STATUS --- */}
{activeSubTab === 'status' && (
        <div className="space-y-6">
          <div className="bg-white border border-luxury-brown-200/60 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-luxury-brown-950 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-luxury-gold-600" /> Operational Room Status & Housekeeping Board
                </h3>
                <p className="text-xs text-luxury-brown-500">Live operational status: Available, Occupied, Reserved, Dirty, Clean, Inspection, Out of Order, Out of Service, Maintenance.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={floorFilter}
                  onChange={e => setFloorFilter(e.target.value)}
                  className="bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl px-3 py-2 text-xs text-luxury-brown-900 font-serif"
                >
                  <option value="All">All Floors</option>
                  {knownFloorOptions.map(fl => (
                    <option key={fl} value={fl}>{fl}</option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={e => setStatusFilter(e.target.value)}
                  className="bg-luxury-beige-50 border border-luxury-brown-200 rounded-xl px-3 py-2 text-xs text-luxury-brown-900 font-serif"
                >
                  <option value="All">All Operational Statuses</option>
                  <option value="Available">Available</option>
                  <option value="Occupied">Occupied</option>
                  <option value="Reserved">Reserved</option>
                  <option value="Dirty">Dirty</option>
                  <option value="Clean">Clean</option>
                  <option value="Inspection">Inspection Required</option>
                  <option value="Out of Order">Out of Order (OOO)</option>
                  <option value="Out of Service">Out of Service (OOS)</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Blocked">Blocked</option>
                </select>
              </div>
            </div>

            {/* Room Status Cards Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {filteredRooms.map(room => (
                <div key={room.id} className="bg-white border border-luxury-brown-200 rounded-2xl p-4 shadow-xs space-y-3 hover:border-luxury-gold-500 transition-all">
                  {room.images?.[0] && (
                    <div className="h-32 w-full rounded-xl overflow-hidden border border-luxury-brown-100">
                      <img src={room.images[0]} alt={`Room ${room.number}`} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="font-serif font-bold text-luxury-brown-950 text-base">Room {room.number}</h4>
                      <span className="text-[10px] uppercase font-mono text-luxury-brown-500">{room.category} • {room.floor || '1st Floor'}</span>
                    </div>
                    <span className={`text-[9px] font-mono font-bold px-2.5 py-1 border rounded-full uppercase tracking-wide ${getStatusBadge(room.status)}`}>
                      {room.status}
                    </span>
                  </div>

                  <div className="bg-luxury-beige-50 p-2.5 rounded-xl text-xs space-y-1 border border-luxury-brown-100">
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">TARIFF:</span>
                      <strong className="text-luxury-gold-700">₹{Number(room.rate || 0).toLocaleString()}/N</strong>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">CLEANING:</span>
                      <strong className={room.cleaningStatus === 'Clean' ? 'text-emerald-700' : 'text-amber-700'}>
                        {room.cleaningStatus || 'Clean'}
                      </strong>
                    </div>
                    <div className="flex justify-between text-[10px] font-mono">
                      <span className="text-luxury-brown-500">EXTRA BED:</span>
                      <strong className={room.allowExtraBed !== false ? 'text-emerald-700 font-bold' : 'text-rose-700 font-bold'}>
                        {room.allowExtraBed !== false ? '✓ Possible' : '✕ Not Allowed'}
                      </strong>
                    </div>
                    {room.outOfOrderReason && (
                      <div className="text-[10px] text-red-800 font-mono italic">
                        Note: {room.outOfOrderReason}
                      </div>
                    )}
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
                      <button
                        onClick={() => setSelectedRoomForStatus(room)}
                        className="py-1.5 px-2 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                        title="Change Room Operational Status"
                      >
                        <Edit2 className="w-3.5 h-3.5 shrink-0" /> Status
                      </button>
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
                        <>
                          <button
                            onClick={() => handleEditRoomClick(room)}
                            className="flex-1 py-1 px-2 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-900 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                            title="Edit Room Details & Photo"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDeleteRoom(room.id, room.number)}
                            className="p-1 px-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs rounded-xl transition-colors flex items-center justify-center cursor-pointer"
                            title="Delete Room"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
{/* --- SUB-TAB 8: SETTINGS --- */}
    </>
  );
};
