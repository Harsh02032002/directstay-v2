import React from 'react';
import { UserCheck, Eye, Sparkles, Plus, BedDouble, Utensils } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import CalendarBookingView from '../.././CalendarBookingView';
import { normalizeCategory, PREFERRED_CATEGORY_ORDER } from '../utils/roomCategories';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function RoomMatrix({ model }: { model: ScreenModel }) {
  const {
    dashboardMainTab, rooms, bookings, onUpdateBookings, onUpdateRooms, onAddAuditLog,
    getRoomOccupancyStatus, setRackStatusFilter, rackStatusFilter, getRoomActiveBooking, onCheckIn,
    handleOpenFoodBillModal, handleOpenEditModal, handleCleanRoomUnit,
  } = model;

  return (
    <>
      {dashboardMainTab === 'matrix' ? (
        <div className="bg-white rounded-2xl border border-luxury-brown-200/70 p-4 shadow-sm no-print">
          <CalendarBookingView
            rooms={rooms}
            bookings={bookings}
            onUpdateBookings={onUpdateBookings || (() => {})}
            onUpdateRooms={onUpdateRooms || (() => {})}
            onAddAuditLog={onAddAuditLog}
          />
        </div>
      ) : (
        /* LIVE ROOM STATUS RACK */
        <div className="bg-white rounded-2xl border border-luxury-brown-200/70 shadow-sm p-4 sm:p-5 space-y-4 no-print">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 pb-3 border-b border-luxury-brown-100">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-luxury-brown-950 flex items-center gap-2">
                <BedDouble className="w-4 h-4 text-luxury-gold-500 shrink-0" />
                <span>Live Room Status Rack (Click Room for Booking Details or Quick Book)</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-luxury-brown-400 mt-0.5">
                Grouped by Asset Categories • Synchronized with Front Desk, Housekeeping & POS Room Service
              </p>
            </div>

            {/* Status Filter Chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', 'Available', 'Occupied', 'Booked', 'Dirty', 'Blocked'] as const).map((st) => {
                const count = st === 'All'
                  ? rooms.length
                  : rooms.filter(r => getRoomOccupancyStatus(r) === st).length;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setRackStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 border cursor-pointer ${
                      rackStatusFilter === st
                        ? 'bg-amber-100 text-amber-950 border-amber-400 font-bold shadow-2xs'
                        : 'bg-luxury-beige-50/60 text-luxury-brown-600 border-luxury-brown-200 hover:bg-luxury-beige-100'
                    }`}
                  >
                    <span>{st}</span>
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-white text-luxury-brown-900 font-bold border border-luxury-brown-100">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Grouped by Asset Categories */}
          <div className="space-y-5">
            {(() => {
              const uniqueCategories = Array.from(
                new Set(rooms.map((r) => normalizeCategory(r.category || (r as any).type || 'Standard')).filter(Boolean))
              ).sort((a, b) => {
                const idxA = PREFERRED_CATEGORY_ORDER.indexOf(a);
                const idxB = PREFERRED_CATEGORY_ORDER.indexOf(b);
                if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                if (idxA !== -1) return -1;
                if (idxB !== -1) return 1;
                return a.localeCompare(b);
              });

              return uniqueCategories.map((categoryName) => {
                const categoryRooms = rooms
                  .filter((r) => {
                    const rCat = normalizeCategory(r.category || (r as any).type || 'Standard');
                    if (rCat !== categoryName) return false;
                    if (rackStatusFilter === 'All') return true;
                    return getRoomOccupancyStatus(r) === rackStatusFilter;
                  })
                  .sort((a, b) => {
                    const numA = parseInt(String(a.number).replace(/\D/g, ''), 10) || 0;
                    const numB = parseInt(String(b.number).replace(/\D/g, ''), 10) || 0;
                    return numA - numB;
                  });

                if (categoryRooms.length === 0) return null;

              return (
                <div key={categoryName} className="space-y-3">
                  <div className="flex items-center justify-between bg-gradient-to-r from-[#FAF6EE] to-white border border-[#E8DEC8] px-3.5 py-2 rounded-xl shadow-2xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] shadow-xs" />
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] via-[color:var(--ds-accent,#CEA346)] to-[color:var(--ds-accent,#BE9032)] text-[color:var(--ds-primary,#17120F)] font-black text-xs sm:text-sm uppercase tracking-wider shadow-xs border border-[color:var(--ds-accent,#C49A3A)]/40">
                        {categoryName}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white text-[#3E5068] border border-[#E2D6BE]">
                        {categoryRooms.length} {categoryRooms.length === 1 ? 'room' : 'rooms'}
                      </span>
                    </div>
                    <div className="text-[11px] sm:text-xs text-slate-600 flex items-center gap-1">
                      <span className="text-slate-400 font-medium">Base Tariff:</span>
                      <strong className="text-[color:var(--ds-primary,#17120F)] font-bold font-mono">₹{(categoryRooms[0]?.rate || 2000).toLocaleString()}</strong>
                      <span className="text-slate-400">/ night</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                    {categoryRooms.map((room) => {
                      const occStatus = getRoomOccupancyStatus(room);
                      const activeBooking = getRoomActiveBooking(room);

                      let borderClass = 'border-emerald-300 bg-white hover:border-emerald-500';
                      let badgeClass = 'bg-emerald-100 text-emerald-800 border-emerald-300';

                      if (occStatus === 'Occupied') {
                        borderClass = 'border-blue-300 bg-white hover:border-blue-500';
                        badgeClass = 'bg-blue-100 text-blue-800 border-blue-300';
                      } else if (occStatus === 'Booked') {
                        borderClass = 'border-purple-300 bg-purple-50/20 hover:border-purple-500';
                        badgeClass = 'bg-purple-100 text-purple-800 border-purple-300';
                      } else if (occStatus === 'Dirty') {
                        borderClass = 'border-amber-300 bg-amber-50/20 hover:border-amber-500';
                        badgeClass = 'bg-amber-100 text-amber-800 border-amber-300';
                      } else if (occStatus === 'Blocked') {
                        borderClass = 'border-slate-300 bg-slate-50';
                        badgeClass = 'bg-slate-100 text-slate-700 border-slate-300';
                      }

                      return (
                        <div
                          key={room.id}
                          className={`p-3.5 rounded-xl border transition shadow-2xs flex flex-col justify-between min-h-[142px] ${borderClass}`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-1.5">
                              <div>
                                <h4 className="font-extrabold text-sm text-luxury-brown-950">
                                  Room {room.number}
                                </h4>
                                <p className="text-[11px] text-luxury-brown-400">
                                  {room.floor ? (room.floor.toLowerCase().includes('floor') ? room.floor : `${room.floor} Floor`) : '1st Floor'} • {room.bedType || 'King Size Bed'}
                                </p>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeClass}`}>
                                {occStatus}
                              </span>
                            </div>

                            <div className="mt-2 text-xs">
                              {occStatus === 'Occupied' && activeBooking ? (
                                <div className="space-y-0.5">
                                  <div className="font-bold text-luxury-brown-900 truncate">{activeBooking.guestName}</div>
                                  <div className="flex justify-between text-[11px] text-luxury-brown-500 font-mono">
                                    <span>{activeBooking.checkInDate}</span>
                                    <span className="text-rose-600 font-bold">Due ₹{((activeBooking.bookingAmount || (activeBooking as any).totalAmount || (activeBooking as any).roomRate || 0) - (activeBooking.advanceAmount || 0)).toLocaleString()}</span>
                                  </div>
                                </div>
                              ) : occStatus === 'Booked' && activeBooking ? (
                                <div className="space-y-0.5">
                                  <div className="font-bold text-luxury-brown-900 truncate">{activeBooking.guestName}</div>
                                  <div className="text-[10px] text-purple-700 font-mono">Arriving: {activeBooking.checkInDate}</div>
                                </div>
                              ) : occStatus === 'Dirty' ? (
                                <div className="text-[11px] text-amber-800 font-medium">Housekeeping required before next check-in</div>
                              ) : occStatus === 'Blocked' ? (
                                <div className="text-[11px] text-slate-500 font-medium">Out of Service / Maintenance</div>
                              ) : (
                                <div className="font-mono text-xs font-bold text-luxury-brown-800">
                                  ₹{(room.rate || 2000).toLocaleString()}{' '}
                                  <span className="text-[10px] font-normal text-luxury-brown-400">/ night</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Quick Actions per Room */}
                          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5 text-xs">
                            {occStatus === 'Available' ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onCheckIn({
                                    id: `WALK-${Date.now().toString().slice(-4)}`,
                                    guestName: '',
                                    mobile: '',
                                    roomNumber: room.number,
                                    roomType: room.category,
                                    checkInDate: getTodayIst(),
                                    checkOutDate: getTodayIst(),
                                    bookingAmount: room.rate || 2000,
                                    advanceAmount: 0,
                                    bookingSource: 'Walk-in' as any,
                                    paymentMethod: 'Cash' as any,
                                    status: 'Confirmed' as any,
                                    adults: 1,
                                    children: 0,
                                    createdAt: new Date().toISOString()
                                  } as any)}
                                  className="flex-1 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition shadow-2xs"
                                >
                                  <Plus className="w-3 h-3" /> Book
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenFoodBillModal(room, activeBooking)}
                                  className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer transition shadow-2xs"
                                  title="Add Food / Room Service"
                                >
                                  <Utensils className="w-3 h-3" /> Food
                                </button>
                                <button
                                  type="button"
                                  onClick={() => showToast(`Housekeeping Task assigned for Room ${room.number}`, 'info')}
                                  className="px-2 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition"
                                >
                                  Task
                                </button>
                              </>
                            ) : occStatus === 'Occupied' ? (
                              <>
                                {activeBooking && (
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEditModal(activeBooking)}
                                    className="flex-1 py-1 px-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition shadow-2xs"
                                    title="View Guest Stay & Folio Profile"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => handleOpenFoodBillModal(room, activeBooking)}
                                  className="px-2 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer transition shadow-2xs"
                                  title="Add Food / Room Service"
                                >
                                  <Utensils className="w-3 h-3" /> Food
                                </button>
                                <button
                                  type="button"
                                  onClick={() => showToast(`Housekeeping Task assigned for Room ${room.number}`, 'info')}
                                  className="px-2 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition"
                                >
                                  Task
                                </button>
                              </>
                            ) : occStatus === 'Booked' ? (
                              <>
                                {activeBooking && (
                                  <button
                                    type="button"
                                    onClick={() => onCheckIn(activeBooking)}
                                    className="flex-1 py-1 rounded-lg bg-purple-600 hover:bg-purple-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition shadow-2xs"
                                  >
                                    <UserCheck className="w-3 h-3" /> Check-In
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => showToast(`Housekeeping Task assigned for Room ${room.number}`, 'info')}
                                  className="px-2 py-1 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-700 font-semibold text-[11px] flex items-center gap-1 cursor-pointer transition"
                                >
                                  Task
                                </button>
                              </>
                            ) : occStatus === 'Dirty' ? (
                              <button
                                type="button"
                                onClick={() => handleCleanRoomUnit(room.number)}
                                className="w-full py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs flex items-center justify-center gap-1 cursor-pointer transition shadow-2xs"
                              >
                                <Sparkles className="w-3.5 h-3.5" /> Clean Room (Dirty)
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">Maintenance</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            });
          })()}
        </div>
        </div>
      )}
    </>
  );
}
