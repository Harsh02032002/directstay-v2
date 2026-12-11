import React from 'react';
import { Printer, Receipt, X, Edit, BedDouble, LogIn, LogOut, ArrowLeftRight, CreditCard } from 'lucide-react';
import { canPerformReservationAction, extractEventVenueLabel, formatDisplayTime12h, formatShortHumanDate } from '../../reservationHelpers';
import type { ScreenModel } from '../types';
import { openReservationEdit } from '../utils/openReservationEdit';

export default function ReservationDetails({ model }: { model: ScreenModel }) {
  const {
    activeViewingItem, renderStatusPill, setViewingReservationItem, rooms, handleEditClick, currentRole,
    onCheckIn, executeCheckInWithHousekeepingGuard, handleOpenCheckOutAction, handleOpenRoomChangeModal,
    handleOpenPaymentModal, handleGenerateOrViewInvoice, handlePrintFilledGrc,
  } = model;

  return (
    <>
      {activeViewingItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 no-print">
          <div className="bg-white rounded-2xl border border-[color:var(--ds-accent,#C49A3A)]/30 shadow-2xl max-w-3xl w-full overflow-hidden max-h-[92vh] flex flex-col animate-fadeIn">
            <div className="bg-[#1E1610] text-[#FBF4E0] px-6 py-4 flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40 shrink-0">
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h3 className="text-base font-serif font-bold text-[#FBF4E0]">
                    Reservation #{activeViewingItem.booking.id}
                  </h3>
                  {renderStatusPill(activeViewingItem.canonicalStatus)}
                  <span className="px-2 py-0.5 rounded bg-[color:var(--ds-accent,#C49A3A)]/20 text-[#F3D078] border border-[color:var(--ds-accent,#C49A3A)]/40 text-[10.5px] font-bold">
                    {activeViewingItem.primarySegment}
                  </span>
                </div>
                <p className="text-xs text-[#FBF4E0]/75 mt-1">
                  Booked on {activeViewingItem.bookedOnDate} ({activeViewingItem.bookedOnTime}) • Source: {activeViewingItem.booking.bookingSource}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingReservationItem(null)}
                className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              {/* Financial Settlement Cards: Total Payable | Received | Pending | Settlement */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5">
                  <span className="text-[10px] uppercase font-bold text-slate-500 block">Total Folio Amount</span>
                  <strong className="text-lg font-mono font-extrabold text-slate-900 mt-0.5 block">
                    ₹{activeViewingItem.financials.totalPayable.toLocaleString('en-IN')}
                  </strong>
                  <span className="text-[10px] text-slate-500">
                    Incl. ₹{activeViewingItem.financials.taxAmount.toLocaleString('en-IN')} GST
                  </span>
                </div>

                <div className="bg-emerald-50/90 border border-emerald-200 rounded-xl p-3.5">
                  <span className="text-[10px] uppercase font-bold text-emerald-700 block">Received Amount</span>
                  <strong className="text-lg font-mono font-extrabold text-emerald-800 mt-0.5 block">
                    ₹{activeViewingItem.financials.receivedAmount.toLocaleString('en-IN')}
                  </strong>
                  <span className="text-[10px] text-emerald-700">
                    {activeViewingItem.booking.paymentMethod || 'Recorded Receipts'}
                  </span>
                </div>

                <div
                  className={`rounded-xl p-3.5 border ${
                    activeViewingItem.financials.pendingAmount > 0
                      ? 'bg-rose-50/90 border-rose-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <span
                    className={`text-[10px] uppercase font-bold block ${
                      activeViewingItem.financials.pendingAmount > 0 ? 'text-rose-700' : 'text-slate-500'
                    }`}
                  >
                    Pending Balance
                  </span>
                  <strong
                    className={`text-lg font-mono font-extrabold mt-0.5 block ${
                      activeViewingItem.financials.pendingAmount > 0 ? 'text-rose-700' : 'text-slate-700'
                    }`}
                  >
                    ₹{activeViewingItem.financials.pendingAmount.toLocaleString('en-IN')}
                  </strong>
                  <span className="text-[10px] text-slate-500">
                    {activeViewingItem.financials.pendingAmount <= 0 ? 'Cleared / Nil Due' : 'Balance Due'}
                  </span>
                </div>

                <div className="bg-[#FFFDF7] border border-[color:var(--ds-accent,#C49A3A)]/40 rounded-xl p-3.5">
                  <span className="text-[10px] uppercase font-bold text-[color:var(--ds-accent-dark,#8B691E)] block">
                    {activeViewingItem.canonicalStatus === 'Cancelled' ? 'Net Retained' : 'Settlement Amount'}
                  </span>
                  <strong className="text-lg font-mono font-extrabold text-luxury-brown-950 mt-0.5 block">
                    ₹{activeViewingItem.financials.settlementAmount.toLocaleString('en-IN')}
                  </strong>
                  <span className="text-[10px] text-[color:var(--ds-accent-dark,#8B691E)]">
                    {activeViewingItem.financials.refundedAmount > 0
                      ? `Refunded ₹${activeViewingItem.financials.refundedAmount.toLocaleString('en-IN')}`
                      : activeViewingItem.financials.isFullySettled
                      ? 'Fully Settled'
                      : 'Active Folio'}
                  </span>
                </div>
              </div>

              {/* Guest & Stay Overview Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="font-bold uppercase text-[10.5px] tracking-wider text-[color:var(--ds-accent-dark,#8B691E)] border-b border-slate-100 pb-1.5">
                    Guest &amp; Segment Details
                  </div>
                  <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                    <span className="text-slate-500">Guest Name:</span>
                    <strong className="text-slate-900">{activeViewingItem.booking.guestName}</strong>
                    <span className="text-slate-500">Mobile:</span>
                    <span className="font-mono font-semibold text-slate-800">{activeViewingItem.booking.mobile || '-'}</span>
                    <span className="text-slate-500">Guests:</span>
                    <span className="font-semibold text-slate-800">{activeViewingItem.paxLabel}</span>
                    <span className="text-slate-500">Nationality / ID:</span>
                    <span className="text-slate-800">
                      {activeViewingItem.booking.nationality || 'Indian'}
                      {activeViewingItem.booking.aadhaarNumber ? ` • ${activeViewingItem.booking.aadhaarNumber}` : ''}
                    </span>
                    {activeViewingItem.booking.companyName && (
                      <>
                        <span className="text-slate-500">Company / GSTIN:</span>
                        <span className="font-semibold text-indigo-800">
                          {activeViewingItem.booking.companyName}
                          {activeViewingItem.booking.gstNumber ? ` (${activeViewingItem.booking.gstNumber})` : ''}
                        </span>
                      </>
                    )}
                    {extractEventVenueLabel(activeViewingItem.booking) && (
                      <>
                        <span className="text-slate-500">Event / Venue:</span>
                        <span className="font-semibold text-purple-800">
                          {extractEventVenueLabel(activeViewingItem.booking)}
                        </span>
                      </>
                    )}
                    {activeViewingItem.booking.travelAgentName && (
                      <>
                        <span className="text-slate-500">Travel Agent:</span>
                        <span className="font-semibold text-[color:var(--ds-accent-dark,#8B691E)]">
                          {activeViewingItem.booking.travelAgentName}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl p-4 space-y-2">
                  <div className="font-bold uppercase text-[10.5px] tracking-wider text-[color:var(--ds-accent-dark,#8B691E)] border-b border-slate-100 pb-1.5">
                    Stay Schedule &amp; Room Allocation
                  </div>
                  <div className="grid grid-cols-2 gap-y-1.5 text-xs">
                    <span className="text-slate-500">Check-In:</span>
                    <strong className="text-emerald-800">
                      {formatShortHumanDate(activeViewingItem.booking.checkInDate)} ({formatDisplayTime12h(activeViewingItem.booking.checkInTime, '12:00 PM')})
                    </strong>
                    <span className="text-slate-500">Check-Out:</span>
                    <strong className="text-rose-800">
                      {activeViewingItem.booking.checkOutDate
                        ? `${formatShortHumanDate(activeViewingItem.booking.checkOutDate)} (${formatDisplayTime12h(activeViewingItem.booking.checkOutTime, '11:00 AM')})`
                        : 'Open Stay'}
                    </strong>
                    <span className="text-slate-500">Duration:</span>
                    <span className="font-semibold text-slate-800">
                      {activeViewingItem.nightsCount} {activeViewingItem.nightsCount === 1 ? 'Night' : 'Nights'} ({activeViewingItem.durationHoursLabel})
                    </span>
                    <span className="text-slate-500">Meal Plan:</span>
                    <span className="font-semibold text-slate-800">{activeViewingItem.booking.mealPlan || 'EP (Room Only)'}</span>
                    <span className="text-slate-500">Rooms:</span>
                    <strong className="text-slate-900">{activeViewingItem.displayRoomsLabel}</strong>
                  </div>
                </div>
              </div>

              {/* Multi-Room Breakdown for Group Bookings */}
              {activeViewingItem.roomNumbers.length > 0 && (
                <div className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold uppercase text-[10.5px] tracking-wider text-[color:var(--ds-accent-dark,#8B691E)]">
                      Allocated Rooms ({activeViewingItem.roomNumbers.length} {activeViewingItem.roomNumbers.length === 1 ? 'Room' : 'Rooms in Booking'})
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {activeViewingItem.roomNumbers.map(rn => {
                      const rmObj = rooms.find(r => String(r.number).trim() === rn);
                      const brObj = activeViewingItem.booking.bookedRooms?.find(b => String(b.roomNumber).trim() === rn);
                      return (
                        <div key={rn} className="bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex items-center justify-between">
                          <div>
                            <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                              <BedDouble className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                              Room {rn}
                            </div>
                            <div className="text-[10.5px] text-slate-500 uppercase font-bold">
                              {brObj?.category || rmObj?.category || activeViewingItem.booking.roomType}
                            </div>
                          </div>
                          <div className="text-right font-mono">
                            <div className="font-bold text-slate-800">
                              ₹{Number(brObj?.rate || rmObj?.rate || 0).toLocaleString('en-IN')}/N
                            </div>
                            {rmObj && (
                              <span className="text-[9.5px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-600">
                                {rmObj.cleaningStatus || rmObj.status}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Itemized Folio Charges & Receipts */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="bg-slate-50 px-4 py-2.5 font-bold uppercase text-[10.5px] tracking-wider text-slate-700 border-b border-slate-200">
                  Itemized Folio Charges &amp; Payment Ledger
                </div>
                <div className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                  {activeViewingItem.financials.stayBill.bill.lines.map((ln, idx) => (
                    <div key={idx} className="px-4 py-2 flex items-center justify-between gap-2">
                      <div>
                        <span className="font-semibold text-slate-800">{ln.description}</span>
                        {ln.dateLabel && <span className="text-[10px] text-slate-400 ml-2">{ln.dateLabel}</span>}
                      </div>
                      <div className="font-mono font-bold whitespace-nowrap">
                        {ln.type === 'receipt' ? (
                          <span className="text-emerald-700">- ₹{Number(ln.receipts || 0).toLocaleString('en-IN')}</span>
                        ) : (
                          <span className="text-slate-900">₹{Number(ln.charges || 0).toLocaleString('en-IN')}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Quick Actions */}
            <div className="bg-slate-50 px-6 py-3.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const bk = activeViewingItem.booking;
                    setViewingReservationItem(null);
                    openReservationEdit(bk, {
                      onCheckIn,
                      handleEditClick,
                      isStandaloneCheckin: Boolean((activeViewingItem as any).isStandaloneCheckin),
                    });
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#b0882e] text-[color:var(--ds-primary,#17120F)] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Edit className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                {canPerformReservationAction('checkIn', activeViewingItem.canonicalStatus, currentRole) && onCheckIn && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeViewingItem;
                      setViewingReservationItem(null);
                      executeCheckInWithHousekeepingGuard(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Check-In</span>
                  </button>
                )}

                {canPerformReservationAction('checkOut', activeViewingItem.canonicalStatus, currentRole) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeViewingItem;
                      setViewingReservationItem(null);
                      handleOpenCheckOutAction(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Check-Out</span>
                  </button>
                )}

                {canPerformReservationAction('roomChange', activeViewingItem.canonicalStatus, currentRole) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeViewingItem;
                      setViewingReservationItem(null);
                      handleOpenRoomChangeModal(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Room Change</span>
                  </button>
                )}

                {canPerformReservationAction('payment', activeViewingItem.canonicalStatus, currentRole) && (
                  <button
                    type="button"
                    onClick={() => {
                      const target = activeViewingItem;
                      setViewingReservationItem(null);
                      handleOpenPaymentModal(target);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>Payment</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const bk = activeViewingItem.booking;
                    setViewingReservationItem(null);
                    handleGenerateOrViewInvoice(bk);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Receipt className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                  <span>Invoice</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePrintFilledGrc(activeViewingItem)}
                  className="px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print GRC</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setViewingReservationItem(null)}
                className="px-4 py-1.5 rounded-lg border border-slate-300 text-slate-700 font-bold text-xs hover:bg-white cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
