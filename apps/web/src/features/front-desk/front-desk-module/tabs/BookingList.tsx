import React from 'react';
import { Eye, LogIn, LogOut, FileText, Trash2, CheckCircle2, Utensils, Edit3, ArrowRightLeft, CalendarPlus, Printer, CreditCard } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';
import BookingDateFilters from '../components/BookingDateFilters';

export default function BookingList({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, filteredBookings, fdPage, fdPageSize, getPaymentStatusBadge, onSelectBooking,
    setEditingId, setBookingType, setCompanyName, setCompanyGst, setGstInvoice, setGstSlab,
    setCheckInDate, setCheckOutDate, setIsOpenStay, setNumGuests, setMobile, setCustomerName, setEmail,
    setAddress, setComingFrom, setGoingTo, setTourNo, setSource, setRequirements, setPrimaryDocType,
    setPrimaryDocNumber, setPrimaryDocImage, setAdditionalOccupants, onSubTabChange,
    setCancelModalBooking, setCancelMode, setCancelRefundAmt, setCancelReason, onOpenCheckIn,
    onExtendStay, onLateCheckOut, setLifecycleBanner, setRoomShiftModalBooking, setShiftTargetRoom, availableCleanRooms,
    onOpenRoomOrder, onQuickCheckOut, onDeleteGuestRecord, setDeleteGuestTarget, onPrintGrc,
    onOpenInvoice, setFdPageSize, setFdPage, onOpenRecordPayment,
  } = model;

  return (
    <>
      {(normalizedSubTab === 'dashboard' ||
        normalizedSubTab === 'reservations' ||
        normalizedSubTab === 'inhouse' ||
        normalizedSubTab === 'checkin' ||
        normalizedSubTab === 'checkout') && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <BookingDateFilters model={model} />

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                  <th className="py-3 px-2.5">Booking #</th>
                  <th className="py-3 px-2.5">Guest & Occupants</th>
                  <th className="py-3 px-2.5">Room & Plan</th>
                  <th className="py-3 px-2.5">Stay Dates</th>
                  <th className="py-3 px-2.5">Total / Paid / Due</th>
                  <th className="py-3 px-2.5">Booking & Pay Status</th>
                  <th className="py-3 px-2.5 text-right">Lifecycle Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {(() => {
                  const subTabFiltered = filteredBookings.filter((b) => {
                    if (normalizedSubTab === 'inhouse') return b.isCheckedIn && !b.isCheckedOut;
                    if (normalizedSubTab === 'reservations') return !b.isCheckedIn && !b.isCheckedOut;
                    if (normalizedSubTab === 'checkin')
                      return !b.isCheckedIn && !b.isCheckedOut && b.status !== 'Cancelled' && b.status !== 'No-Show';
                    if (normalizedSubTab === 'checkout')
                      return (
                        b.isCheckedIn ||
                        b.isCheckedOut ||
                        b.status === 'Checked In' ||
                        b.status === 'Confirmed'
                      );
                    return true;
                  });
                  if (subTabFiltered.length === 0) {
                    return (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-slate-500">
                          No bookings found for the selected filter. Click <strong>+ Walk-In Booking</strong> to create a new reservation.
                        </td>
                      </tr>
                    );
                  }
                  const fdStartIndex = (fdPage - 1) * fdPageSize;
                  const fdEndIndex = Math.min(fdStartIndex + fdPageSize, subTabFiltered.length);
                  const paginated = subTabFiltered.slice(fdStartIndex, fdEndIndex);
                  return paginated.map((booking) => {
                    const payBadge = getPaymentStatusBadge(booking);
                    return (
                      <tr
                        key={booking.id}
                        onClick={() => onSelectBooking(booking)}
                        className="hover:bg-amber-50/30 cursor-pointer transition"
                      >
                        <td className="py-3 px-2.5 font-bold text-slate-900 whitespace-nowrap">
                          <div>#{booking.bookingNo.replace(/^#/, '')}</div>
                          <div className="text-[10px] text-amber-700 font-semibold">
                            {booking.source}
                          </div>
                        </td>
                        <td className="py-3 px-2.5">
                          <div className="font-bold text-slate-900">{booking.customerName}</div>
                          <div className="text-[11px] text-slate-500">
                            +91 {booking.mobile} • {booking.numGuests} Guests
                          </div>
                        </td>
                        <td className="py-3 px-2.5">
                          <div className="flex flex-wrap gap-1 mb-0.5">
                            {booking.roomNumbers.map((rn) => (
                              <span
                                key={rn}
                                className="px-2 py-0.5 rounded bg-[#FBF0D4] text-[#7A5813] border border-[#DFC078] font-bold text-[10px] whitespace-nowrap"
                              >
                                Room {rn}
                              </span>
                            ))}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {booking.roomCategorySummary}
                          </div>
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-800 text-[11px]">
                            In: {formatDate(booking.checkInDate)}
                          </div>
                          <div className="text-[11px] text-slate-600">
                            Out: {booking.isOpenStay ? 'Open Stay' : formatDate(booking.checkOutDate)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {booking.nights} Night(s) • GST {booking.taxRate}%
                          </div>
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            {formatCurrency(booking.totalPayable)}
                          </div>
                          <div className="text-[11px] text-emerald-700 font-semibold">
                            Paid/Adv: {formatCurrency(booking.amountPaid)}
                          </div>
                          {(booking.refundAmount || 0) > 0 && (
                            <div className="text-[11px] font-extrabold text-purple-700">
                              Refunded: {formatCurrency(booking.refundAmount || 0)}
                            </div>
                          )}
                          {booking.dueAmount > 0 && booking.status !== 'Cancelled' && (
                            <div className="text-[11px] font-bold text-rose-600">
                              Due: {formatCurrency(booking.dueAmount)}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-2.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                booking.status === 'Checked In'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : booking.status === 'Confirmed'
                                  ? 'bg-blue-100 text-blue-800'
                                  : booking.status === 'Cancelled' || booking.status === 'No-Show'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {booking.status === 'Confirmed' ? '✓ Confirmed' : `Booking: ${booking.status}`}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded border text-[10px] font-bold ${payBadge.cls}`}
                            >
                              Pay: {payBadge.label}
                            </span>
                          </div>
                        </td>
                        <td
                          className="py-3 px-2.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex flex-wrap items-center justify-end gap-1 max-w-[240px] ml-auto">
                            {/* Edit Booking: for un-checked-in bookings */}
                            {!booking.isCheckedIn &&
                              !booking.isCheckedOut &&
                              booking.status !== 'Cancelled' &&
                              booking.status !== 'No-Show' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(booking.id);
                                    setBookingType(booking.bookingType);
                                    setCompanyName(booking.companyName || '');
                                    setCompanyGst(booking.companyGst || '');
                                    setGstInvoice(booking.gstInvoice);
                                    setGstSlab(booking.taxRate || 5);
                                    setCheckInDate(booking.checkInDate);
                                    setCheckOutDate(booking.checkOutDate);
                                    setIsOpenStay(Boolean(booking.isOpenStay));
                                    setNumGuests(booking.numGuests);
                                    setMobile(booking.mobile);
                                    setCustomerName(booking.customerName);
                                    setEmail(booking.email);
                                    setAddress(booking.address);
                                    setComingFrom(booking.comingFrom || '');
                                    setGoingTo(booking.goingTo || '');
                                    setTourNo(booking.tourNo || booking.voucherNumber || '');
                                    setSource(booking.source);
                                    setRequirements(booking.requirements);
                                    const priG = booking.guests?.[0];
                                    setPrimaryDocType(priG?.documentType || 'Aadhaar Card');
                                    setPrimaryDocNumber(priG?.documentNumber || '');
                                    setPrimaryDocImage(priG?.documentImageUrl);
                                    setAdditionalOccupants(
                                      (booking.guests || []).slice(1).map((cg) => ({
                                        id: cg.id,
                                        name: cg.name,
                                        age: cg.age || 26,
                                        gender: cg.gender || 'Female',
                                        idNumber: cg.documentNumber || '',
                                        docType: cg.documentType || 'Aadhaar Card',
                                        docImage: cg.documentImageUrl,
                                      }))
                                    );
                                    onSubTabChange('reservations');
                                    setTimeout(() => {
                                      document.getElementById('frontdesk-booking-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                    }, 80);
                                  }}
                                  className="px-2 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                  title="Edit Reservation"
                                >
                                  <Edit3 className="w-3 h-3 shrink-0" />
                                  <span>Edit</span>
                                </button>
                              )}

                            {/* Cancel & Refund: for un-checked-in bookings */}
                            {!booking.isCheckedIn &&
                              !booking.isCheckedOut &&
                              booking.status !== 'Cancelled' &&
                              booking.status !== 'No-Show' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCancelModalBooking(booking);
                                    setCancelMode('Cancelled');
                                    setCancelRefundAmt(booking.amountPaid);
                                    setCancelReason('Guest requested date change / cancellation prior to arrival');
                                  }}
                                  className="px-2 py-1.5 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                  title="Cancel Booking & Authorize Refund"
                                >
                                  <span>Cancel & Refund</span>
                                </button>
                              )}

                            {/* Check-In Action: for un-checked-in bookings */}
                            {!booking.isCheckedIn &&
                              !booking.isCheckedOut &&
                              booking.status !== 'Cancelled' &&
                              booking.status !== 'No-Show' && (
                                <button
                                  type="button"
                                  onClick={() => onOpenCheckIn(booking)}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                                >
                                  <LogIn className="w-3 h-3 shrink-0" />
                                  <span>Check-In</span>
                                </button>
                              )}

                            {/* Cancelled & Refunded Badge */}
                            {(booking.status === 'Cancelled' || booking.status === 'No-Show') && (
                              <span className="px-2 py-1 rounded-lg bg-purple-50 text-purple-800 border border-purple-200 font-bold text-[10px] inline-flex items-center gap-1 whitespace-nowrap">
                                <span>↩ Refunded {formatCurrency(booking.refundAmount || 0)}</span>
                              </span>
                            )}

                            {/* In-House Guest Operations: Settle Now (same as Settlement Pending), Shift, Extend (+1 Day), POS */}
                            {booking.isCheckedIn && !booking.isCheckedOut && (
                              <>
                                {booking.dueAmount > 0 && booking.status !== 'Cancelled' && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenRecordPayment(booking)}
                                    className="px-2 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                    title={`Settle Now: record payment of ${formatCurrency(booking.dueAmount)} due`}
                                  >
                                    <CreditCard className="w-3 h-3 shrink-0" />
                                    <span>Settle Now</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    const extended = onExtendStay ? onExtendStay(booking.id, 1) : undefined;
                                    // true = the old one-click +1 night ran; nothing returned = the Extend Stay box opened
                                    if (extended === true) {
                                      setLifecycleBanner(
                                        `Extended stay by +1 Night for ${booking.customerName} (Room ${booking.roomNumbers.join(
                                          ', '
                                        )})`
                                      );
                                    }
                                  }}
                                  className="px-2 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                  title="Continue / Extend Stay: pick the new check-out date and the rate for each added night"
                                >
                                  <CalendarPlus className="w-3 h-3 shrink-0" />
                                  <span>Extend</span>
                                </button>
                                {onLateCheckOut && (
                                  <button
                                    type="button"
                                    onClick={() => onLateCheckOut(booking.id)}
                                    className="px-2 py-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                    title="Late Check-Out: record the leaving time and the late check-out fee (no extra night)"
                                  >
                                    <span>Late C/O</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRoomShiftModalBooking(booking);
                                    setShiftTargetRoom(availableCleanRooms[0]?.number || '');
                                  }}
                                  className="px-2 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                  title="Shift / Change Room"
                                >
                                  <ArrowRightLeft className="w-3 h-3 shrink-0" />
                                  <span>Shift Rm</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onOpenRoomOrder(booking)}
                                  className="px-2 py-1.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                  title="Add POS / Laundry Service"
                                >
                                  <Utensils className="w-3 h-3 shrink-0" />
                                  <span>+ POS</span>
                                </button>
                              </>
                            )}

                            {/* Checkout Clearance Action: for In-House or on Checkout Desk */}
                            {!booking.isCheckedOut &&
                              booking.status !== 'Cancelled' &&
                              booking.status !== 'No-Show' &&
                              (booking.isCheckedIn ||
                                normalizedSubTab === 'checkout' ||
                                booking.status === 'Checked In') && (
                                <button
                                  type="button"
                                  onClick={() => onQuickCheckOut(booking)}
                                  className="px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
                                  title="Perform Checkout Clearance & Folio Settlement"
                                >
                                  <LogOut className="w-3 h-3 shrink-0" />
                                  <span>Checkout</span>
                                </button>
                              )}

                            {/* Checked Out Completed Badge */}
                            {booking.isCheckedOut && (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[11px] inline-flex items-center gap-1">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                                <span>Checked Out</span>
                              </span>
                            )}

                            {/* Permanent Cascade Delete Guest / Booking */}
                            {onDeleteGuestRecord && (
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteGuestTarget({
                                    bookingId: booking.id,
                                    bookingRef: booking.bookingNo || booking.id,
                                    guestName: booking.customerName,
                                    mobile: booking.mobile,
                                    roomNumbers: booking.roomNumbers || [],
                                    contextLabel: booking.isCheckedIn ? 'In-House Guest' : 'Reservation',
                                  })
                                }
                                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-300 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 transition-colors"
                                title="Permanently Delete Guest & All Linked Data"
                              >
                                <Trash2 className="w-3 h-3 shrink-0" />
                                <span>Delete</span>
                              </button>
                            )}

                            {onPrintGrc && booking.status !== 'Cancelled' && booking.status !== 'No-Show' && (
                              <button
                                type="button"
                                onClick={() => onPrintGrc(booking)}
                                className="px-2 py-1.5 rounded-lg bg-[color:var(--ds-primary,#17120F)] hover:bg-slate-800 text-[color:var(--ds-accent-light,#E0BD6B)] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                                title="Print Guest Registration Card (GRC)"
                              >
                                <Printer className="w-3 h-3 shrink-0" />
                                <span>Print GRC</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onOpenInvoice(booking, 'Booking + Other Services')}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                              title="Confirmation Voucher / GST Invoice"
                            >
                              <FileText className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onSelectBooking(booking)}
                              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 cursor-pointer"
                              title="Booking Confirmation & Details"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  });
                })()}
              </tbody>
            </table>
          </div>

          {/* Dynamic Front Desk Pagination Controls */}
          {(() => {
            const subTabFiltered = filteredBookings.filter((b) => {
              if (normalizedSubTab === 'inhouse') return b.isCheckedIn && !b.isCheckedOut;
              if (normalizedSubTab === 'reservations') return !b.isCheckedIn && !b.isCheckedOut;
              if (normalizedSubTab === 'checkin')
                return !b.isCheckedIn && !b.isCheckedOut && b.status !== 'Cancelled' && b.status !== 'No-Show';
              if (normalizedSubTab === 'checkout') return b.isCheckedIn || b.isCheckedOut;
              return true;
            });
            const fdTotal = subTabFiltered.length;
            const fdTotalPages = Math.max(1, Math.ceil(fdTotal / fdPageSize));
            const fdStartIndex = (fdPage - 1) * fdPageSize;
            const fdEndIndex = Math.min(fdStartIndex + fdPageSize, fdTotal);

            return (
              <div className="p-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 bg-slate-50/50">
                <div className="flex flex-wrap items-center gap-2">
                  <span>
                    Showing <strong className="text-slate-800">{fdTotal === 0 ? 0 : fdStartIndex + 1}</strong> to{' '}
                    <strong className="text-slate-800">{fdEndIndex}</strong> of{' '}
                    <strong className="text-slate-800">{fdTotal}</strong> bookings
                  </span>
                  <div className="flex items-center gap-1.5 ml-0 sm:ml-4">
                    <span>Rows per page:</span>
                    <select
                      value={fdPageSize}
                      onChange={(e) => {
                        setFdPageSize(Number(e.target.value));
                        setFdPage(1);
                      }}
                      className="px-2 py-1 rounded-lg border border-slate-200 bg-white font-semibold text-slate-700 focus:outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value={5}>5</option>
                      <option value={10}>10</option>
                      <option value={20}>20</option>
                      <option value={50}>50</option>
                    </select>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setFdPage((p) => Math.max(1, p - 1))}
                    disabled={fdPage <= 1}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition flex items-center gap-1 ${
                      fdPage <= 1
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 cursor-pointer shadow-2xs'
                    }`}
                  >
                    Previous
                  </button>

                  {Array.from({ length: fdTotalPages }, (_, i) => i + 1)
                    .filter((p) => p === 1 || p === fdTotalPages || Math.abs(p - fdPage) <= 1)
                    .map((p, idx, arr) => {
                      const prev = arr[idx - 1];
                      const isCurrent = p === fdPage;
                      return (
                        <React.Fragment key={p}>
                          {prev && p - prev > 1 && <span className="px-1 text-slate-400">...</span>}
                          <button
                            type="button"
                            onClick={() => setFdPage(p)}
                            className={`w-8 h-8 rounded-lg font-bold text-xs transition ${
                              isCurrent
                                ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white shadow-2xs'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 cursor-pointer'
                            }`}
                          >
                            {p}
                          </button>
                        </React.Fragment>
                      );
                    })}

                  <button
                    type="button"
                    onClick={() => setFdPage((p) => Math.min(fdTotalPages, p + 1))}
                    disabled={fdPage >= fdTotalPages}
                    className={`px-3 py-1.5 rounded-lg border font-semibold transition flex items-center gap-1 ${
                      fdPage >= fdTotalPages
                        ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 cursor-pointer shadow-2xs'
                    }`}
                  >
                    Next
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </>
  );
}
