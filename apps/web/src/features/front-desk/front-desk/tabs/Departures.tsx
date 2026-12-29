import React from 'react';
import { Booking } from '@directstay/shared/types/pms';
import { LogOut, Search, Printer, Calendar, Edit } from 'lucide-react';
import type { ScreenModel } from '../types';
import { ListPager, usePagedRows } from '../../../../shared/ui/ListPager';

export default function Departures({ model }: { model: ScreenModel }) {
  const {
    currentSubTab, filteredCheckoutGuests, applyCheckoutDatePreset, checkoutDatePreset, checkoutSearch,
    setCheckoutSearch, checkoutFromDate, setCheckoutDatePreset, setCheckoutFromDate, checkoutToDate,
    setCheckoutToDate, computeConfirmGuestFinancials, bookings, handlePrintGuestGrc,
    handleOpenEditInHouseGuest, handleOpenCheckoutConfirmModal,
  } = model;
  const departuresPager = usePagedRows(filteredCheckoutGuests || [], 10);

  return (
    <>
      {currentSubTab === 'checkout' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <h3 className="text-lg font-serif font-bold text-[#263449] flex items-center gap-2">
                  <LogOut className="w-5 h-5 text-[#D92D4B]" /> Express Check-Out & Departure Settlement Desk
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Process departure folios, verify 8 Invoice Conditions, apply auto CGST + SGST from Settings, & issue final GST tax invoices.
                </p>
              </div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="px-3.5 py-1.5 bg-[#FFF1F3] text-[#D92D4B] border border-[#FECDD6] font-mono text-xs rounded-full font-bold whitespace-nowrap">
                  {filteredCheckoutGuests.length} Pending Departures
                </span>
              </div>
            </div>

            {/* Date-Wise Filter Bar (Asia/Kolkata timezone, Default: Today) */}
            <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-950 flex items-center gap-1 mr-1">
                  <Calendar className="w-3.5 h-3.5 text-rose-700" />
                  Departure / Check-Out Filter:
                </span>
                {(
                  [
                    { id: 'today', label: 'Today (Due Out)' },
                    { id: 'yesterday', label: 'Yesterday' },
                    { id: 'this_week', label: 'This Week' },
                    { id: 'this_month', label: 'This Month' },
                    { id: 'all', label: 'All Dates' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyCheckoutDatePreset(p.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                      checkoutDatePreset === p.id
                        ? 'bg-slate-900 text-amber-400 shadow-xs'
                        : 'bg-white hover:bg-rose-100/80 text-slate-700 border border-rose-200/80'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <div className="relative w-48">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={checkoutSearch}
                    onChange={(e) => setCheckoutSearch(e.target.value)}
                    placeholder="Search room, guest..."
                    className="w-full pl-8 pr-2.5 py-1 rounded-lg border border-rose-200 bg-white font-medium text-slate-800 text-xs"
                  />
                </div>
                <input
                  type="date"
                  value={checkoutFromDate}
                  onChange={(e) => {
                    setCheckoutDatePreset('custom');
                    setCheckoutFromDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-rose-300 bg-white font-bold text-slate-800 text-xs"
                />
                <span className="text-slate-400 font-bold">→</span>
                <input
                  type="date"
                  value={checkoutToDate}
                  onChange={(e) => {
                    setCheckoutDatePreset('custom');
                    setCheckoutToDate(e.target.value);
                  }}
                  className="px-2.5 py-1 rounded-lg border border-rose-300 bg-white font-bold text-slate-800 text-xs"
                />
                <button
                  type="button"
                  onClick={() => applyCheckoutDatePreset('today')}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-slate-600 hover:bg-slate-100 font-bold text-[11px] cursor-pointer"
                >
                  Reset to Today
                </button>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full min-w-[900px] text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[color:var(--ds-primary,#17120F)] text-white font-mono font-bold uppercase">
                    <th className="p-3.5 whitespace-nowrap">Room</th>
                    <th className="p-3.5 whitespace-nowrap">Guest Name</th>
                    <th className="p-3.5 whitespace-nowrap">Check-In</th>
                    <th className="p-3.5 whitespace-nowrap">Exp. Check-Out</th>
                    <th className="p-3.5 whitespace-nowrap">Total Tariff (Incl. CGST+SGST)</th>
                    <th className="p-3.5 whitespace-nowrap">Paid</th>
                    <th className="p-3.5 whitespace-nowrap">Outstanding Balance</th>
                    <th className="p-3.5 text-right whitespace-nowrap">Settlement Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {departuresPager.pageRows.map(guest => {
                    const liveCalc = computeConfirmGuestFinancials(guest);
                    const totalPaid = liveCalc.alreadyPaid;
                    const totalEst = liveCalc.grandTotal;
                    const balance = liveCalc.balanceDue;
                    const associatedBooking =
                      bookings.find(b => b.id === guest.id) ||
                      bookings.find(b => b.roomNumber === guest.roomNumber && !b.isCompleted);
                    const targetBookingForCheckout: Booking = associatedBooking || ({
                      id: guest.id,
                      guestName: guest.guestName,
                      mobile: guest.mobile,
                      roomNumber: guest.roomNumber,
                      roomType: guest.roomType || 'Standard',
                      checkInDate: guest.checkInDate,
                      checkOutDate: guest.checkOutDate,
                      advanceAmount: guest.advanceAmount || 0,
                      paymentMethod: guest.paymentMethod || 'UPI',
                      status: 'Confirmed',
                      isCheckedIn: true
                    } as unknown as Booking);

                    return (
                      <tr key={guest.id} className="hover:bg-[#FDF8ED] transition-colors">
                        <td className="p-3.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[color:var(--ds-primary,#17120F)] text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-lg font-mono font-bold text-xs whitespace-nowrap">
                            Room {guest.roomNumber}
                          </span>
                        </td>
                        <td className="p-3.5 font-bold font-serif text-[#263449] text-sm whitespace-nowrap">{guest.guestName}</td>
                        <td className="p-3.5 font-mono text-[#263449] whitespace-nowrap">{guest.checkInDate}</td>
                        <td className="p-3.5 font-mono font-bold text-[#D92D4B] whitespace-nowrap">{guest.checkOutDate}</td>
                        <td className="p-3.5 font-mono font-bold text-[#263449] whitespace-nowrap">₹{totalEst.toLocaleString()}</td>
                        <td className="p-3.5 font-mono text-[#15805D] font-bold whitespace-nowrap">₹{totalPaid.toLocaleString()}</td>
                        <td className="p-3.5 font-mono font-bold whitespace-nowrap">
                          {balance > 0 ? (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#FFF1F3] text-[#D92D4B] border border-[#FECDD6] text-[11px]">
                              ₹{balance.toLocaleString()} Due
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#ECFDF5] text-[#15805D] border border-[#A7F3D0] text-[11px]">
                              ₹0 (Fully Paid)
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handlePrintGuestGrc(guest)}
                              className="px-3 py-1.5 bg-white hover:bg-[#FDF8ED] text-[#263449] border border-slate-300 font-bold rounded-lg text-xs shadow-2xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              title="Print Official Guest Registration Card (GRC)"
                            >
                              <Printer className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Print GRC
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenEditInHouseGuest(guest)}
                              className="px-3 py-1.5 bg-white hover:bg-[#FDF8ED] text-[#263449] border border-[color:var(--ds-accent,#C49A3A)] font-bold rounded-lg text-xs shadow-2xs inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              title="Edit stay dates, room transfer, extra bed, discount, or advance"
                            >
                              <Edit className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" /> Edit Stay
                            </button>
                            <button
                              type="button"
                              onClick={() => handleOpenCheckoutConfirmModal(guest)}
                              className="px-4 py-1.5 bg-[#D92D4B] hover:bg-[#B4223B] text-white font-bold rounded-lg text-xs shadow-sm inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                              title="Open Check-Out Confirmation & Room Damage / Fine Inspection Box"
                            >
                              <LogOut className="w-3.5 h-3.5" /> Check-Out & Room Fine
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredCheckoutGuests.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-10 text-center text-slate-400 italic">
                        No pending departures or check-outs found for the selected date filter. Click &quot;Reset to Today&quot; or select &quot;All Dates&quot; to view all.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <ListPager {...departuresPager} label="departures" />
          </div>
        </div>
      )}
    </>
  );
}
