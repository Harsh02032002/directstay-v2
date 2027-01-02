import React from 'react';
import { BedDouble, Plus, LogIn, LogOut, Ban, Utensils, Eye, ClipboardList } from 'lucide-react';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { normalizeCategory } from '../../../../shared/lib/roomCategory';
import { useDashboardModule } from '../context';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export const Part3Section: React.FC = () => {
  const {
    rooms,
    onOpenQuickAddBooking,
    onSelectBooking,
    onOpenCheckIn,
    onQuickCheckOut,
    onOpenRoomTasks,
    onOpenRoomOrder,
    onNavigate,
    roomFilter,
    setRoomFilter,
    findBookingForRoom,
    findUpcomingBookingForRoom,
    categories,
  } = useDashboardModule();
  return (
    <>
<div className="bg-white rounded-2xl border border-[#E8DEC8] p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[color:var(--ds-primary,#17120F)] flex items-center gap-2 leading-snug">
              <BedDouble className="w-4 h-4 sm:w-5 sm:h-5 text-[color:var(--ds-accent,#C49A3A)] shrink-0" />
              <span>Live Room Status Rack (Click Room for Booking Details or Quick Book)</span>
            </h2>
            <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 leading-relaxed">
              Grouped by Asset Categories • Click any room card to book, view details, assign tasks, or settle folio.
            </p>
          </div>

          <div className="grid grid-cols-3 sm:flex sm:flex-wrap items-center gap-1.5 w-full md:w-auto">
            {(['All', 'Available', 'Occupied', 'Confirmed', 'Dirty', 'Out of Service'] as const).map((status) => {
              const count =
                status === 'All'
                  ? rooms.length
                  : status === 'Dirty'
                  ? rooms.filter((r) => r.status === 'Dirty' || r.cleaningStatus === 'Dirty').length
                  : rooms.filter((r) => r.status === status).length;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => setRoomFilter(status)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-xl text-[11px] sm:text-xs font-semibold transition flex items-center justify-between sm:justify-center gap-1.5 whitespace-nowrap border cursor-pointer ${
                    roomFilter === status
                      ? 'bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] via-[color:var(--ds-accent,#CEA346)] to-[color:var(--ds-accent,#BE9032)] text-[color:var(--ds-primary,#17120F)] font-bold shadow-2xs border-[color:var(--ds-accent,#C49A3A)]'
                      : 'bg-[#FAF6EE] text-[#3E5068] border-[#E2D6BE] hover:bg-[#F2E8D2]'
                  }`}
                >
                  <span>{status === 'Confirmed' ? 'Booked' : status === 'Out of Service' ? 'Blocked' : status}</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-white/85 text-[#263449] font-bold">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-5">
          {rooms.length === 0 ? (
            <div className="py-7 px-4 text-center bg-[#FAF6EE]/60 rounded-2xl border border-dashed border-[#DFC078] space-y-2.5">
              <div className="w-10 h-10 rounded-2xl bg-amber-100/80 text-amber-600 flex items-center justify-center mx-auto">
                <BedDouble className="w-5 h-5" />
              </div>
              <div className="text-sm font-bold text-slate-800">No Rooms Added Yet</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto leading-relaxed">
                Add your hotel room inventory and categories in Room Management to start accepting bookings.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('rooms', 'dashboard')}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Add Rooms in Room Management</span>
              </button>
            </div>
          ) : (
            (() => {
              const matchingTotal = rooms.filter((r) => {
                if (roomFilter === 'All') return true;
                if (roomFilter === 'Dirty') return r.status === 'Dirty' || r.cleaningStatus === 'Dirty';
                return r.status === roomFilter;
              }).length;

              if (matchingTotal === 0) {
                const filterDisplay =
                  roomFilter === 'Confirmed' ? 'Booked' : roomFilter === 'Out of Service' ? 'Blocked' : roomFilter;
                return (
                  <div className="py-6 px-4 text-center bg-slate-50/80 rounded-xl border border-dashed border-slate-200 space-y-2">
                    <div className="text-xs sm:text-sm font-bold text-slate-700">
                      No rooms currently in &ldquo;{filterDisplay}&rdquo; status
                    </div>
                    <p className="text-[11px] text-slate-500">
                      All {rooms.length} room(s) in your inventory are under other operational statuses.
                    </p>
                    <button
                      type="button"
                      onClick={() => setRoomFilter('All')}
                      className="px-3 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 font-bold text-xs inline-flex items-center gap-1 cursor-pointer"
                    >
                      Show All Rooms ({rooms.length})
                    </button>
                  </div>
                );
              }

              return categories.map((category) => {
                const categoryRooms = rooms
                  .filter((r) => {
                    if (normalizeCategory(r.category) !== category) return false;
                    if (roomFilter === 'All') return true;
                    if (roomFilter === 'Dirty') return r.status === 'Dirty' || r.cleaningStatus === 'Dirty';
                    return r.status === roomFilter;
                  })
                  .sort((a, b) => {
                    const numA = parseInt(String(a.number).replace(/\D/g, ''), 10) || 0;
                    const numB = parseInt(String(b.number).replace(/\D/g, ''), 10) || 0;
                    return numA - numB;
                  });

                if (categoryRooms.length === 0) return null;

                return (
                  <div key={category} className="space-y-3">
                    <div className="flex items-center justify-between bg-gradient-to-r from-[#FAF6EE] to-white border border-[#E8DEC8] px-3.5 py-2 rounded-xl shadow-2xs">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[color:var(--ds-accent,#C49A3A)] shadow-xs" />
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-gradient-to-r from-[color:var(--ds-accent-2,#DFB962)] via-[color:var(--ds-accent,#CEA346)] to-[color:var(--ds-accent,#BE9032)] text-[color:var(--ds-primary,#17120F)] font-black text-xs sm:text-sm uppercase tracking-wider shadow-xs border border-[color:var(--ds-accent,#C49A3A)]/40">
                          {category}
                        </span>
                        <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white text-[#3E5068] border border-[#E2D6BE]">
                          {categoryRooms.length} {categoryRooms.length === 1 ? 'room' : 'rooms'}
                        </span>
                      </div>
                      <div className="text-[11px] sm:text-xs text-slate-600 flex items-center gap-1">
                        <span className="text-slate-400 font-medium">Base Tariff:</span>
                        <strong className="text-[color:var(--ds-primary,#17120F)] font-bold font-mono">{formatCurrency(categoryRooms[0]?.rate || 2000)}</strong>
                        <span className="text-slate-400">/ night</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-3.5">
                      {categoryRooms.map((room) => {
                        const activeBooking = findBookingForRoom(room);
                        const upcomingBooking = !activeBooking ? findUpcomingBookingForRoom(room) : undefined;
                        const isDirty = room.status === 'Dirty' || room.cleaningStatus === 'Dirty';

                        let cardStyle = 'border-emerald-200 bg-emerald-50/40 hover:border-emerald-400';
                        let badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-300';
                        let statusLabel = 'Available';

                        if (room.status === 'Occupied' || (activeBooking && activeBooking.isCheckedIn && !activeBooking.isCheckedOut)) {
                          cardStyle = 'border-blue-200 bg-blue-50/40 hover:border-blue-400';
                          badgeStyle = 'bg-blue-100 text-blue-800 border-blue-300';
                          statusLabel = 'Occupied';
                        } else if (room.status === 'Confirmed' || activeBooking) {
                          cardStyle = 'border-indigo-200 bg-indigo-50/40 hover:border-indigo-400';
                          badgeStyle = 'bg-indigo-100 text-indigo-800 border-indigo-300';
                          statusLabel = 'Booked';
                        } else if (isDirty) {
                          cardStyle = 'border-amber-300 bg-amber-50/50 hover:border-amber-500';
                          badgeStyle = 'bg-amber-100 text-amber-800 border-amber-300';
                          statusLabel = 'Dirty';
                        } else if (room.status === 'Out of Service') {
                          cardStyle = 'border-rose-200 bg-rose-50/40 hover:border-rose-400';
                          badgeStyle = 'bg-rose-100 text-rose-800 border-rose-300';
                          statusLabel = 'Blocked';
                        }

                        return (
                          <div
                            key={room.id}
                            onClick={() => {
                              if (activeBooking) {
                                onSelectBooking(activeBooking);
                              }
                            }}
                            className={`rounded-xl border p-3.5 transition flex flex-col justify-between min-h-[148px] min-w-0 overflow-hidden ${cardStyle} ${
                              activeBooking ? 'cursor-pointer' : ''
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-start justify-between gap-2 min-w-0">
                                <div className="min-w-0">
                                  <div className="text-sm font-extrabold text-slate-900 truncate">{room.name}</div>
                                  <div className="text-[11px] text-slate-500 truncate">{room.floor} • {room.bedType}</div>
                                </div>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 whitespace-nowrap ${badgeStyle}`}>
                                  {statusLabel}
                                </span>
                              </div>

                              {/* Body details */}
                              <div className="mt-2.5 min-w-0">
                                {activeBooking ? (
                                  <div className="space-y-1 min-w-0">
                                    <div className="text-xs font-bold text-slate-900 truncate">
                                      {activeBooking.customerName}
                                    </div>
                                    <div className="flex items-center justify-between gap-1 text-[11px] text-slate-600">
                                      <span className="truncate">{activeBooking.nights} Night(s)</span>
                                      <span
                                        className={`font-bold shrink-0 ${
                                          activeBooking.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-600'
                                        }`}
                                      >
                                        {activeBooking.dueAmount > 0
                                          ? `Due ₹${Number(activeBooking.dueAmount || 0).toLocaleString('en-IN')}`
                                          : 'Settled'}
                                      </span>
                                    </div>
                                  </div>
                                ) : room.status === 'Out of Service' ? (
                                  <div className="text-[11px] text-rose-700 font-medium flex items-center gap-1 mt-1">
                                    <Ban className="w-3.5 h-3.5 shrink-0" />
                                    <span className="truncate">{room.blockedReason || 'Blocked for Maintenance'}</span>
                                  </div>
                                ) : isDirty ? (
                                  <div className="text-[11px] text-amber-800 font-medium mt-1">
                                    Housekeeping required before next check-in
                                  </div>
                                ) : (
                                  <div className="space-y-1 mt-1">
                                    <div className="text-xs font-bold text-slate-700">
                                      {formatCurrency(room.rate)}{' '}
                                      <span className="text-[10px] font-normal text-slate-500">/ night</span>
                                    </div>
                                    {upcomingBooking && (
                                      <div
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          onSelectBooking(upcomingBooking);
                                        }}
                                        className="text-[10px] font-semibold text-indigo-700 bg-indigo-50 border border-indigo-200 rounded-md px-1.5 py-0.5 truncate cursor-pointer hover:bg-indigo-100"
                                        title={`Upcoming Advance Booking: ${upcomingBooking.customerName} (${upcomingBooking.checkInDate})`}
                                      >
                                        Next: {upcomingBooking.customerName} ({upcomingBooking.checkInDate})
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Card Footer Actions */}
                            <div
                              className="mt-3 pt-2 border-t border-slate-200/60 flex flex-wrap items-center gap-1.5 w-full min-w-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {activeBooking ? (
                                activeBooking.isCheckedIn && !activeBooking.isCheckedOut ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onQuickCheckOut(activeBooking)}
                                      data-checkout-due={String(activeBooking.checkOutDate || '').slice(0, 10) <= getTodayIst() ? 'today' : 'later'}
                                      className={`flex-1 min-w-0 py-1.5 px-2 rounded-lg ${String(activeBooking.checkOutDate || '').slice(0, 10) <= getTodayIst() ? 'bg-rose-600 hover:bg-rose-700 text-white' : 'bg-amber-400 hover:bg-amber-500 text-slate-900'} font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer shadow-sm whitespace-nowrap`}
                                      title="Check-Out Guest & Settle Folio"
                                    >
                                      <LogOut className="w-3 h-3 shrink-0" />
                                      <span className="truncate">Check-Out</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onOpenRoomOrder(activeBooking)}
                                      className="py-1.5 px-2 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer shrink-0 shadow-2xs whitespace-nowrap"
                                      title="Order Food (POS Room Service)"
                                    >
                                      <Utensils className="w-3 h-3 text-amber-600 shrink-0" />
                                      <span>Food</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onSelectBooking(activeBooking)}
                                      className="py-1.5 px-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-[11px] transition flex items-center justify-center cursor-pointer shrink-0"
                                      title="View Booking Details, GRC & Invoices"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => onOpenCheckIn(activeBooking)}
                                      className="flex-1 min-w-0 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer shadow-sm whitespace-nowrap"
                                      title="Check-In Guest"
                                    >
                                      <LogIn className="w-3 h-3 shrink-0" />
                                      <span className="truncate">Check-In</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onSelectBooking(activeBooking)}
                                      className="py-1.5 px-2.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
                                      title="View Booking Details & Print GRC"
                                    >
                                      <Eye className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                      <span>Details</span>
                                    </button>
                                  </>
                                )
                              ) : room.status === 'Out of Service' || isDirty ? (
                                <button
                                  type="button"
                                  onClick={() => onOpenRoomTasks(room)}
                                  className={`w-full py-1.5 px-3 rounded-lg text-[11px] font-semibold transition flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap ${
                                    isDirty
                                      ? 'bg-amber-500 text-slate-950 font-bold'
                                      : 'bg-white hover:bg-slate-50 text-slate-700 border border-slate-300'
                                  }`}
                                >
                                  <ClipboardList className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{isDirty ? 'Clean Room (Dirty)' : 'Maintenance Tasks'}</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5 w-full">
                                  <button
                                    type="button"
                                    onClick={() => onOpenQuickAddBooking(room, 'checkin')}
                                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer shadow-sm whitespace-nowrap"
                                    title="Book Room Now"
                                  >
                                    <Plus className="w-3 h-3 shrink-0" />
                                    <span>Book Room</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOpenRoomTasks(room)}
                                    className="py-1.5 px-2 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-semibold text-[11px] transition flex items-center justify-center cursor-pointer shrink-0"
                                    title="Assign Task or Note for Room"
                                  >
                                    <ClipboardList className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              });
            })()
          )}
        </div>
      </div>
{/* ==================================================================== */}
{/* ROW 3: TODAY'S ARRIVALS & TODAY'S DEPARTURES TABLES                  */}
{/* ==================================================================== */}
    </>
  );
};
