import React, { useState } from 'react';
import { Booking, GuestCheckIn } from '@directstay/shared/types/pms';
import { Building2, LogOut, FileCheck, Search, Printer, Phone, Calendar, Eye, RefreshCw, Trash2, Droplets, Bed, Receipt, ArrowRightLeft, CreditCard, CalendarPlus, Clock } from 'lucide-react';
import type { ScreenModel } from '../types';
import StayTariffModal, { type StayTariffMode } from '../modals/StayTariffModal';
import { ListPager, usePagedRows } from '../../../../shared/ui/ListPager';

export default function InHouseGuestList({ model }: { model: ScreenModel }) {
  const {
    inHouseSearch, setInHouseSearch, setEditingWaterBottleRecord, setWaterQuantity, setWaterIsChargeable,
    setWaterUnitPrice, defaultWaterBottleRate, setShowWaterBottleModal, applyInHouseDatePreset,
    inHouseDatePreset, inHouseFromDate, setInHouseDatePreset, setInHouseFromDate, inHouseToDate,
    setInHouseToDate, activeInHouseGuests, computeConfirmGuestFinancials, bookings, todayStr,
    handleOpenGuestOnCheckInForm, handleOpenEditInHouseGuest, setSelectedBookingForInvoice,
    onSelectSubTab, setViewingGrc, handlePrintGuestGrc, handleOpenCheckoutConfirmModal,
    onCascadeDeleteGuest, setDeleteGuestTarget, onSettleNow,
    setWaterRoomNo, handleOpenAllocateServiceModal, hotelSettings, currentRole, selectedHotelId,
  } = model;
  const inHousePager = usePagedRows(activeInHouseGuests || [], 10);
  const [stayAction, setStayAction] = useState<{ mode: StayTariffMode; guest: GuestCheckIn } | null>(null);
  const bookingOf = (g: GuestCheckIn) =>
    (bookings || []).find((b: Booking) => b && (b.id === g.bookingId || b.id === g.id)) || null;

  return (
    <>
          <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-luxury-brown-100 pb-4">
              <div>
                <h3 className="text-lg font-serif font-bold text-[#263449] flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-[color:var(--ds-accent,#C49A3A)]" /> In-House Active Guest Roster
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Currently checked-in guests, occupied room folios, room charges & stay durations.
                </p>
              </div>

              <div className="flex items-center gap-3 w-full md:w-auto flex-wrap sm:flex-nowrap">
                <div className="relative flex-1 md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={inHouseSearch}
                    onChange={e => setInHouseSearch(e.target.value)}
                    placeholder="Search by Guest Name, Room, Mobile..."
                    className="w-full bg-white border border-luxury-brown-200 rounded-xl pl-9 pr-3 py-2 text-xs text-[#263449] focus:outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
                  />
                </div>
                <button
                  onClick={() => {
                    setEditingWaterBottleRecord(null);
                    setWaterQuantity(2);
                    setWaterIsChargeable(false);
                    setWaterUnitPrice(defaultWaterBottleRate);
                    setShowWaterBottleModal(true);
                  }}
                  className="px-4 py-2 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/30 font-bold text-xs rounded-xl hover:bg-[#241C17] transition-all shrink-0 flex items-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs"
                >
                  <Droplets className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" /> Log Water Bottles
                </button>
              </div>
            </div>

            {/* Date-Wise Filter Bar (Asia/Kolkata timezone, Default: Today) */}
            <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900 flex items-center gap-1 mr-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  Date Filter:
                </span>
                {(
                  [
                    { id: 'today', label: 'Today' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'all', label: 'All Dates' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyInHouseDatePreset(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      inHouseDatePreset === p.id
                        ? 'bg-slate-900 text-amber-400 shadow-xs'
                        : 'bg-white hover:bg-amber-100/80 text-slate-700 border border-amber-200/80'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[11px] font-bold text-slate-600">From → To:</span>
                <input
                  type="date"
                  value={inHouseFromDate}
                  onChange={(e) => {
                    setInHouseDatePreset('custom');
                    setInHouseFromDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <span className="text-slate-400 font-bold">→</span>
                <input
                  type="date"
                  value={inHouseToDate}
                  onChange={(e) => {
                    setInHouseDatePreset('custom');
                    setInHouseToDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-amber-300 bg-white font-bold text-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => applyInHouseDatePreset('today')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                >
                  Reset to Today
                </button>
                <span className="ml-2 text-xs text-slate-600 font-medium">
                  Showing <strong>{activeInHouseGuests.length}</strong> active in-house guests
                </span>
              </div>
            </div>

            {/* In-House Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[920px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[color:var(--ds-primary,#17120F)] text-white font-mono font-bold uppercase">
                    <th className="p-3.5 whitespace-nowrap">Room</th>
                    <th className="p-3.5 whitespace-nowrap">Primary Guest</th>
                    <th className="p-3.5 whitespace-nowrap">Contact</th>
                    <th className="p-3.5 whitespace-nowrap">Check-In Date</th>
                    <th className="p-3.5 whitespace-nowrap">Exp. Check-Out</th>
                    <th className="p-3.5 whitespace-nowrap">Advance Paid</th>
                    <th className="p-3.5 whitespace-nowrap">Status</th>
                    <th className="p-3.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {activeInHouseGuests.length > 0 ? (
                    inHousePager.pageRows.map(guest => {
                      const liveGuestCalc = computeConfirmGuestFinancials(guest);
                      const effectiveAdvancePaid = liveGuestCalc.alreadyPaid;
                      const uniquePayModes = Array.from(
                        new Set(
                          (liveGuestCalc.payments || [])
                            .filter(p => Number(p.amount) > 0 && p.method)
                            .map(p => String(p.method))
                        )
                      );
                      const associatedBooking =
                        bookings.find(b => b.id === guest.id) ||
                        bookings.find(b => b.roomNumber === guest.roomNumber && !b.isCompleted);
                      const effectivePayModeLabel =
                        uniquePayModes.length > 0
                          ? uniquePayModes.join(' + ')
                          : guest.paymentMethod || associatedBooking?.paymentMethod || 'UPI';
                      const targetBookingForCheckout: Booking = associatedBooking || ({
                        id: guest.id,
                        guestName: guest.guestName,
                        mobile: guest.mobile,
                        roomNumber: guest.roomNumber,
                        roomType: guest.roomType || 'Standard',
                        checkInDate: guest.checkInDate,
                        checkOutDate: guest.checkOutDate,
                        advanceAmount: effectiveAdvancePaid,
                        paymentMethod: (uniquePayModes[0] || guest.paymentMethod || 'UPI') as any,
                        status: 'Confirmed',
                        isCheckedIn: true
                      } as unknown as Booking);
                      return (
                        <tr key={guest.id} className="hover:bg-[#FDF8ED] transition-colors">
                          <td className="p-3.5 whitespace-nowrap">
                            {guest.roomNumber && String(guest.roomNumber).includes(',') ? (
                              <div className="flex flex-wrap items-center gap-1 max-w-[200px]">
                                {String(guest.roomNumber).split(',').map((rn, rIdx) => (
                                  <span key={rIdx} className="inline-flex items-center gap-1 px-2 py-0.5 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-lg font-mono font-bold text-xs whitespace-nowrap shadow-2xs">
                                    <Bed className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)]" />
                                    {rn.trim()}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-lg font-mono font-bold text-xs whitespace-nowrap shadow-2xs">
                                <Bed className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                                Room {guest.roomNumber}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[#263449] font-serif font-bold text-sm leading-tight">{guest.guestName}</span>
                              {(() => {
                                const rawBt = String(
                                  (guest as any).bookingType ||
                                  (guest as any).bookingCategory ||
                                  (guest.isGroupCheckIn ? 'Group' : guest.companyName ? 'Corporate' : 'Individual')
                                );
                                const label =
                                  rawBt.toLowerCase().includes('event') || rawBt.toLowerCase().includes('banquet')
                                    ? 'Event / Banquet'
                                    : rawBt.toLowerCase().includes('corp')
                                    ? 'Corporate'
                                    : rawBt.toLowerCase().includes('group')
                                    ? 'Group'
                                    : 'Individual';
                                const cls =
                                  label === 'Corporate'
                                    ? 'bg-indigo-50 text-indigo-800 border-indigo-200'
                                    : label === 'Group'
                                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                                    : label === 'Event / Banquet'
                                    ? 'bg-purple-50 text-purple-800 border-purple-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200';
                                return (
                                  <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold border uppercase tracking-wide ${cls}`}>
                                    {label}
                                  </span>
                                );
                              })()}
                            </div>
                            <span className="inline-block text-[10.5px] font-mono font-semibold text-slate-500 mt-0.5">
                              Guests: {guest.numGuests || 1} Adult(s)
                            </span>
                            {Number(guest.extraPersonChargeApplied || guest.extraPersonChargesApplied || 0) > 0 && (
                              <span className="ml-1.5 inline-block px-1.5 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200 font-mono text-[9.5px] font-bold">
                                +Extra Pax ₹{Number(guest.extraPersonChargeApplied || guest.extraPersonChargesApplied || 0).toLocaleString('en-IN')}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            <span className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#263449] text-xs">
                              <Phone className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                              {guest.mobile}
                            </span>
                          </td>
                          <td className="p-3.5 font-mono font-semibold text-[#263449] whitespace-nowrap">
                            {guest.checkInDate}
                          </td>
                          <td className="p-3.5 font-mono font-bold whitespace-nowrap">
                            <span className={guest.checkOutDate && String(guest.checkOutDate).slice(0, 10) < todayStr ? "text-rose-700 font-extrabold" : "text-[#9E7822]"}>
                              {guest.checkOutDate}
                            </span>
                            {guest.checkOutDate && String(guest.checkOutDate).slice(0, 10) < todayStr && (
                              <span className="block text-[10px] font-mono font-bold text-rose-600 uppercase tracking-tight">
                                Overdue Check-Out
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            <div className="font-mono font-extrabold text-[#15805D] text-sm leading-tight">
                              ₹{effectiveAdvancePaid.toLocaleString('en-IN')}
                            </div>
                            {effectiveAdvancePaid > 0 && (
                              <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[#15805D] font-mono text-[10px] font-bold uppercase">
                                {effectivePayModeLabel}
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 whitespace-nowrap">
                            {guest.checkOutDate && String(guest.checkOutDate).slice(0, 10) < todayStr ? (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-rose-50 text-rose-700 border border-rose-200 font-bold rounded-full text-[11px] whitespace-nowrap shadow-2xs">
                                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse" />
                                Overdue (Due Out)
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#ECFDF5] text-[#15805D] border border-[#A7F3D0] font-bold rounded-full text-[11px] whitespace-nowrap">
                                <span className="w-1.5 h-1.5 rounded-full bg-[#15805D] animate-pulse" />
                                In-House Stay
                              </span>
                            )}
                          </td>
                          <td className="p-3.5 text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2 flex-nowrap">
                              <button
                                onClick={() => handleOpenGuestOnCheckInForm(guest, true)}
                                title="View All Stay Details on Check-In Form (Read-Only)"
                                className="px-3 py-1.5 bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E40AF] border border-[#BFDBFE] font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5 text-[#2563EB]" /> View
                              </button>
                              <button
                                onClick={() => handleOpenEditInHouseGuest(guest)}
                                title="Room Transfer / Move to another room"
                                className="px-2.5 py-1.5 bg-[#F4F6F9] hover:bg-[#E6EBF2] text-[#263449] border border-[#C2CDD9] font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <ArrowRightLeft className="w-3.5 h-3.5 text-[#2563EB]" /> Transfer Room
                              </button>
                              <button
                                onClick={() => handleOpenGuestOnCheckInForm(guest, false)}
                                title="Edit Stay Details on Check-In Form (Auto-Filled)"
                                className="px-3 py-1.5 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-[color:var(--ds-primary,#17120F)] font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <RefreshCw className="w-3.5 h-3.5" /> Edit
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedBookingForInvoice(targetBookingForCheckout);
                                  onSelectSubTab('billing');
                                }}
                                title="Generate or View Stay Tax Invoice in Invoice System"
                                className="px-3 py-1.5 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#2A211B] text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/40 font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <Receipt className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Invoice
                              </button>
                              <button
                                onClick={() => setViewingGrc(guest)}
                                title="View Guest Registration Card (GRC)"
                                className="px-3 py-1.5 bg-[#F4F6F9] hover:bg-[#E6EBF2] text-[#263449] border border-[#C2CDD9] rounded-lg transition-colors inline-flex items-center gap-1.5 font-bold text-xs cursor-pointer whitespace-nowrap"
                              >
                                <FileCheck className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> GRC
                              </button>
                              <button
                                onClick={() => handlePrintGuestGrc(guest)}
                                title="Print Official Guest Registration Card (GRC)"
                                className="px-3 py-1.5 bg-white hover:bg-[#FDF8ED] text-[#263449] border border-[color:var(--ds-accent,#C49A3A)] rounded-lg transition-colors inline-flex items-center gap-1.5 font-bold text-xs cursor-pointer whitespace-nowrap shadow-2xs"
                              >
                                <Printer className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Print GRC
                              </button>
                              {onSettleNow && Number(liveGuestCalc.balanceDue) > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onSettleNow([
                                      associatedBooking?.id || '',
                                      guest.id,
                                      String((guest as any).bookingId || ''),
                                    ])
                                  }
                                  title={`Settle Now: record payment (₹${Number(liveGuestCalc.balanceDue).toLocaleString('en-IN')} due), same as Settlement Pending`}
                                  className="px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                                >
                                  <CreditCard className="w-3.5 h-3.5" /> Settle Now
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingWaterBottleRecord(null);
                                  setWaterQuantity(1);
                                  setWaterIsChargeable(true);
                                  setWaterUnitPrice(defaultWaterBottleRate);
                                  setWaterRoomNo(guest.roomNumber);
                                  setShowWaterBottleModal(true);
                                }}
                                title="Guest asked for water: give bottles to this room (charge to room bill or complimentary)"
                                className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-300 font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <Droplets className="w-3.5 h-3.5" /> Water
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenAllocateServiceModal(guest.roomNumber)}
                                title="Guest asked for an extra bed, pillow or other service: add it to this room (charge to room bill or complimentary)"
                                className="px-3 py-1.5 bg-violet-50 hover:bg-violet-100 text-violet-800 border border-violet-300 font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <Bed className="w-3.5 h-3.5" /> Extra Bed / Service
                              </button>
                              <button
                                type="button"
                                onClick={() => setStayAction({ mode: 'extend', guest })}
                                title="Continue / Extend Stay: guest is staying on. Pick the new check-out date and the rate for each added night (same booking, no new check-in)."
                                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <CalendarPlus className="w-3.5 h-3.5" /> Continue / Extend Stay
                              </button>
                              <button
                                type="button"
                                onClick={() => setStayAction({ mode: 'late', guest })}
                                title="Late Check-Out: record the leaving time and the late check-out fee (no extra night)."
                                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <Clock className="w-3.5 h-3.5" /> Late Check-Out
                                {Number((guest as any).lateCheckOutCharge) > 0 && (
                                  <span className="ml-0.5 px-1 rounded bg-amber-600 text-white text-[10px]">{String((guest as any).lateCheckOutTime || '')}</span>
                                )}
                              </button>
                              <button
                                onClick={() => handleOpenCheckoutConfirmModal(guest)}
                                title="Open Check-Out Confirmation & Room Damage / Fine Inspection Box"
                                className="px-3 py-1.5 bg-[#D92D4B] hover:bg-[#B4223B] text-white font-bold rounded-lg transition-colors inline-flex items-center gap-1.5 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                              >
                                <LogOut className="w-3.5 h-3.5" /> Check-Out
                              </button>
                              {onCascadeDeleteGuest && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteGuestTarget({
                                      bookingId: guest.bookingId || undefined,
                                      checkinId: guest.id,
                                      bookingRef: guest.bookingId || guest.id,
                                      guestName: guest.guestName,
                                      mobile: guest.mobile,
                                      roomNumbers: [
                                        guest.roomNumber,
                                        ...(Array.isArray(guest.bookedRooms) ? guest.bookedRooms.map((r) => r.roomNumber) : []),
                                      ].filter(Boolean),
                                      contextLabel: 'In-House Guest',
                                    })
                                  }
                                  title="Permanently Delete Guest & All Linked Data"
                                  className="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-bold rounded-lg transition-colors inline-flex items-center gap-1 text-xs shadow-2xs cursor-pointer whitespace-nowrap"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Delete
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-slate-400 italic">
                        No active in-house guests found matching filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <ListPager {...inHousePager} label="guests" />
          </div>
          {stayAction && (
            <StayTariffModal
              key={`${stayAction.mode}-${stayAction.guest.id}`}
              mode={stayAction.mode}
              guest={stayAction.guest}
              booking={bookingOf(stayAction.guest)}
              hotelSettings={hotelSettings}
              hotelId={stayAction.guest.hotelId || (hotelSettings as any)?.id || selectedHotelId}
              currentRole={String(currentRole || '')}
              onClose={() => setStayAction(null)}
            />
          )}
    </>
  );
}
