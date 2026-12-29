import React from 'react';
import { UserCheck, UserX, Printer, Phone, Eye, X, Pencil, Clock, Check, Receipt, Trash2, ArrowUpRight } from 'lucide-react';
import type { ScreenModel } from '../types';
import { ListPager, usePagedRows } from '../../../../shared/ui/ListPager';

export default function BookingsList({ model }: { model: ScreenModel }) {
  const {
    filteredBookings, getBookingStatusText, getBookingAmountVal, openGuestDetailsByBooking,
    handleOpenEditModal, handleGenerateOrViewInvoiceForBooking, invoices, handlePrintCard, onCheckIn,
    handleOpenUpgradeModal, handleOpenCheckoutModal, handleDeleteBooking,
  } = model;
  const bookingsPager = usePagedRows(filteredBookings || [], 10);

  return (
    <>
      <div className="bg-white border border-luxury-brown-200/50 rounded-2xl overflow-hidden shadow-xs no-print">
        {filteredBookings.length === 0 ? (
          <div className="text-center py-20 px-4 space-y-3">
            <div className="w-14 h-14 bg-luxury-beige-50 rounded-full flex items-center justify-center text-luxury-brown-300 mx-auto border border-luxury-gold-500/10">
              <UserX className="size-6 text-luxury-gold-500" />
            </div>
            <div>
              <p className="text-md font-serif font-semibold text-luxury-brown-900">No Reservations Found</p>
              <p className="text-xs text-luxury-brown-400 max-w-md mx-auto mt-1">
                There are no advance bookings or stay logs matching your active filter choices. Try modifying your search parameters.
              </p>
            </div>
          </div>
        ) : (
          <>
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-luxury-beige-50/80 border-b border-luxury-brown-100 font-serif text-luxury-brown-900 uppercase tracking-wider text-[10px]">
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Booking ID</th>
                  <th className="py-3 px-2.5 font-bold text-left whitespace-nowrap">Guest Details</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Mobile Number</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Room Unit</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Room Category</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Booking Amount</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Stay Timeline</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Booking Status</th>
                  <th className="py-3 px-2.5 font-bold text-center whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-luxury-brown-50">
                {bookingsPager.pageRows.map((b) => {
                  const statusText = getBookingStatusText(b);
                  const bAmount = getBookingAmountVal(b);
                  
                  return (
                    <tr key={b.id} className="hover:bg-luxury-brown-50/20 transition-colors">
                      {/* Booking ID */}
                      <td className="py-3 px-2.5 text-center font-mono font-bold text-luxury-brown-950 whitespace-nowrap">
                        {b.id}
                      </td>

                      {/* Guest Details */}
                      <td className="py-3 px-2.5 text-left whitespace-nowrap">
                        <div>
                          <p className="font-serif font-bold text-luxury-brown-900 text-sm">{b.guestName}</p>
                          <p className="text-[10px] font-mono text-luxury-brown-300 uppercase mt-0.5">
                            Source: {b.bookingSource}
                          </p>
                        </div>
                      </td>

                      {/* Mobile Number */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <span className="font-mono text-luxury-brown-850 inline-flex items-center justify-center gap-1 whitespace-nowrap">
                          <Phone className="w-3 h-3 text-luxury-brown-350 shrink-0" />
                          {b.mobile}
                        </span>
                      </td>

                      {/* Room Number */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 bg-[color:var(--ds-primary,#17120F)] !text-[color:var(--ds-accent,#C49A3A)] font-mono font-bold rounded-lg border border-[color:var(--ds-accent,#C49A3A)]/30 whitespace-nowrap text-xs">
                          Room {b.roomNumber}
                        </span>
                      </td>

                      {/* Room Category */}
                      <td className="py-3 px-2.5 text-center font-semibold text-[#263449] whitespace-nowrap">
                        {b.roomType}
                      </td>

                      {/* Booking Amount */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center justify-center">
                          <div className="font-mono font-bold text-[#263449] text-sm">
                            ₹{Number(bAmount || 0).toLocaleString()}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                            Paid: <span className="font-bold text-[#15805D]">₹{Number(b.advanceAmount || 0).toLocaleString()}</span>
                          </div>
                          {b.transactionId && (
                            <div className="text-[9px] text-slate-400 font-mono truncate max-w-[120px] mx-auto select-all" title={b.transactionId}>
                              Txn: {b.transactionId}
                            </div>
                          )}
                          <div className="mt-1">
                            {(() => {
                              const pStat = b.paymentStatus || (b.advanceAmount === 0 ? 'Unpaid' : (b.advanceAmount >= bAmount ? 'Fully Paid' : 'Partially Paid'));
                              switch (pStat) {
                                case 'Fully Paid':
                                  return <span className="inline-block text-[9px] font-bold !text-[#15805D] bg-emerald-50 px-2 py-0.5 rounded-full font-mono border border-emerald-200 whitespace-nowrap">Fully Paid</span>;
                                case 'Partially Paid':
                                  return <span className="inline-block text-[9px] font-bold !text-[#9E7822] bg-amber-50 px-2 py-0.5 rounded-full font-mono border border-amber-200 whitespace-nowrap">Partially Paid</span>;
                                case 'Unpaid':
                                default:
                                  return <span className="inline-block text-[9px] font-bold !text-[#D92D4B] bg-rose-50 px-2 py-0.5 rounded-full font-mono border border-rose-200 whitespace-nowrap">Unpaid</span>;
                              }
                            })()}
                          </div>
                        </div>
                      </td>

                      {/* Stay Timeline */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex flex-col items-start text-[11px] font-mono text-[#263449] font-medium">
                          <p className="flex items-center gap-1.5 whitespace-nowrap">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#15805D] inline-block shrink-0" />
                            {b.checkInDate}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-slate-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#D92D4B] inline-block shrink-0" />
                            {b.checkOutDate} ({b.nights}N)
                          </p>
                        </div>
                      </td>

                      {/* Booking Status Badge */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        {statusText === 'Advance Booking' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 !text-[#9E7822] rounded-full text-[10px] font-bold border border-amber-200 whitespace-nowrap">
                            <Clock className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)] shrink-0" /> Advance Booking
                          </span>
                        )}
                        {statusText === 'Checked In' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 !text-[#15805D] rounded-full text-[10px] font-bold border border-emerald-200 whitespace-nowrap">
                            <UserCheck className="w-3 h-3 text-[#15805D] shrink-0" /> Checked In
                          </span>
                        )}
                        {statusText === 'Checked Out' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 !text-[#263449] rounded-full text-[10px] font-bold border border-slate-200 whitespace-nowrap">
                            <Check className="w-3 h-3 text-slate-500 shrink-0" /> Checked Out
                          </span>
                        )}
                        {statusText === 'Cancelled' && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 !text-[#D92D4B] rounded-full text-[10px] font-bold border border-rose-200 whitespace-nowrap">
                            <X className="w-3 h-3 text-[#D92D4B] shrink-0" /> Cancelled
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3 px-2.5 text-center whitespace-nowrap">
                        <div className="inline-flex justify-center items-center gap-1 flex-nowrap">
                          {/* View details (Icon Only to prevent overflow next to Check-Out) */}
                          <button
                            onClick={() => openGuestDetailsByBooking(b)}
                            title="View guest stay profile details"
                            className="px-2 py-1 border border-luxury-brown-200 bg-white hover:bg-luxury-beige-50 rounded-lg !text-[#263449] inline-flex items-center justify-center transition-colors font-bold text-[10.5px] cursor-pointer shadow-2xs shrink-0"
                          >
                            <Eye className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)] shrink-0" />
                          </button>

                          {/* Edit Details (before checkout only) */}
                          {statusText !== 'Checked Out' && statusText !== 'Cancelled' && (
                            <button
                              onClick={() => handleOpenEditModal(b)}
                              title="Edit guest, rooms, or price particulars"
                              className="px-2 py-1 border border-luxury-brown-200 bg-white hover:bg-luxury-beige-50 rounded-lg !text-[#263449] inline-flex items-center gap-1 transition-colors font-bold text-[10.5px] whitespace-nowrap cursor-pointer shadow-2xs shrink-0"
                            >
                              <Pencil className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)] shrink-0" /> Edit
                            </button>
                          )}
                          
                          {/* Generate / View Invoice */}
                          <button
                            onClick={() => handleGenerateOrViewInvoiceForBooking(b)}
                            title={invoices?.some(i => i.bookingId === b.id) ? "View Official Invoice" : "Generate Official Invoice for Booking"}
                            className="px-2 py-1 bg-[color:var(--ds-primary,#17120F)] hover:bg-[#241C17] !text-[color:var(--ds-accent,#C49A3A)] border border-[color:var(--ds-accent,#C49A3A)]/30 rounded-lg inline-flex items-center gap-1 transition-colors font-bold text-[10.5px] whitespace-nowrap cursor-pointer shadow-2xs shrink-0"
                          >
                            <Receipt className="w-3 h-3 text-[color:var(--ds-accent,#C49A3A)] shrink-0" />
                            <span>{invoices?.some(i => i.bookingId === b.id) ? "View Invoice" : "Invoice"}</span>
                          </button>

                          {/* Print registration card option */}
                          <button
                            onClick={() => handlePrintCard(b)}
                            title="Print registration receipt form"
                            className="px-2 py-1 border border-luxury-brown-200 bg-white hover:bg-luxury-beige-50 rounded-lg !text-[#263449] inline-flex items-center gap-1 transition-colors font-bold text-[10.5px] whitespace-nowrap cursor-pointer shadow-2xs shrink-0"
                          >
                            <Printer className="w-3 h-3 text-[#263449] shrink-0" /> GRC
                          </button>

                          {/* Action specific: Check in only for Advance bookings */}
                          {statusText === 'Advance Booking' && (
                            <button
                              onClick={() => onCheckIn(b)}
                              className="px-2 py-1 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] !text-[color:var(--ds-primary,#17120F)] font-bold rounded-lg inline-flex items-center gap-1 transition-colors text-[10.5px] whitespace-nowrap cursor-pointer shadow-2xs shrink-0"
                            >
                              <UserCheck className="w-3 h-3 shrink-0" /> Check-In
                            </button>
                          )}

                          {/* Action specific: Check out & Upgrade only after Check-In */}
                          {statusText === 'Checked In' && (
                            <>
                              <button
                                onClick={() => handleOpenUpgradeModal(b)}
                                className="px-2 py-1 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] !text-[color:var(--ds-primary,#17120F)] font-bold rounded-lg inline-flex items-center gap-1 transition-colors text-[10.5px] whitespace-nowrap cursor-pointer shadow-2xs shrink-0"
                                title="Upgrade or move guest room during active stay"
                              >
                                <ArrowUpRight className="w-3 h-3 shrink-0" /> Upgrade
                              </button>

                              <button
                                onClick={() => handleOpenCheckoutModal(b)}
                                className="px-2 py-1 bg-[#15805D] hover:bg-[#11694B] !text-white font-bold rounded-lg inline-flex items-center gap-1 transition-colors text-[10.5px] whitespace-nowrap cursor-pointer shadow-2xs shrink-0"
                                title="Begin Checkout Room Verification Checklist"
                              >
                                <UserX className="w-3 h-3 shrink-0" /> Check-Out
                              </button>
                            </>
                          )}

                          {/* Delete Booking Option */}
                          <button
                            onClick={() => handleDeleteBooking(b)}
                            className="px-2 py-1 border border-rose-200 bg-rose-50 hover:bg-rose-100 !text-[#D92D4B] rounded-lg inline-flex items-center gap-1 transition-colors font-bold text-[10.5px] whitespace-nowrap cursor-pointer shrink-0"
                            title="Permanently Delete Booking"
                          >
                            <Trash2 className="w-3 h-3 text-[#D92D4B] shrink-0" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Card list for mobile screens */}
          <div className="block md:hidden divide-y divide-luxury-brown-100">
            {bookingsPager.pageRows.map((b) => {
              const statusText = getBookingStatusText(b);
              const bAmount = getBookingAmountVal(b);
              return (
                <div key={b.id} className="p-4 space-y-3 bg-white">
                  {/* Top Header */}
                  <div className="flex justify-between items-center">
                    <span className="font-mono font-bold text-luxury-brown-950 bg-luxury-beige-100 px-2 py-0.5 rounded text-[10px]">
                      ID: {b.id}
                    </span>
                    <div>
                      {statusText === 'Advance Booking' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 text-amber-700 rounded-full text-[10px] font-bold border border-amber-200/40">
                          <Clock className="w-3 h-3 text-amber-500" /> Advance
                        </span>
                      )}
                      {statusText === 'Checked In' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-800 rounded-full text-[10px] font-bold border border-emerald-200/40">
                          <UserCheck className="w-3 h-3 text-emerald-600 animate-pulse" /> Checked In
                        </span>
                      )}
                      {statusText === 'Checked Out' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-800 rounded-full text-[10px] font-bold border border-slate-200">
                          <Check className="w-3 h-3 text-slate-500" /> Checked Out
                        </span>
                      )}
                      {statusText === 'Cancelled' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-50 text-rose-700 rounded-full text-[10px] font-bold border border-rose-200/40">
                          <X className="w-3 h-3 text-rose-500" /> Cancelled
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Guest and Phone */}
                  <div>
                    <h4 className="font-serif font-bold text-luxury-brown-950 text-sm">{b.guestName}</h4>
                    <p className="text-[11px] text-luxury-brown-600 font-mono flex items-center gap-1 mt-1">
                      <Phone className="w-3 h-3 text-luxury-brown-400" /> {b.mobile}
                    </p>
                  </div>

                  {/* Room Particulars & Stay Timeline */}
                  <div className="grid grid-cols-2 gap-3 bg-luxury-beige-50/60 p-2.5 rounded-xl border border-luxury-brown-100/30 text-[11px]">
                    <div>
                      <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-semibold">Room Assigned</span>
                      <strong className="text-luxury-brown-950 font-mono">Suite {b.roomNumber}</strong>
                      <span className="block text-[10px] text-luxury-brown-500">{b.roomType}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-semibold">Timeline</span>
                      <p className="font-mono text-luxury-brown-900 font-bold">{b.checkInDate} to {b.checkOutDate}</p>
                      <span className="block text-[10px] text-luxury-brown-500 font-mono">({b.nights} {b.nights === 1 ? 'Night' : 'Nights'})</span>
                    </div>
                  </div>

                  {/* Financials */}
                  <div className="space-y-1.5 bg-luxury-beige-50/20 p-2 rounded-lg border border-dashed border-luxury-brown-100">
                    <div className="flex justify-between items-center text-[11px]">
                      <div>
                        <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-semibold">Tariff Amount</span>
                        <strong className="font-mono font-bold text-luxury-brown-900">₹{Number(bAmount || 0).toLocaleString()}</strong>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] uppercase font-mono text-luxury-brown-400 block font-semibold">Advance Deposit</span>
                        <strong className="font-mono font-bold text-emerald-700">₹{Number(b.advanceAmount || 0).toLocaleString()}</strong>
                      </div>
                    </div>
                    <div className="flex justify-between items-center pt-1.5 border-t border-luxury-brown-100/50 text-[10px]">
                      <span className="text-luxury-brown-500 font-mono">
                        {b.transactionId ? `Txn: ${b.transactionId}` : `via ${b.paymentMethod}`}
                      </span>
                      {(() => {
                        const pStat = b.paymentStatus || (b.advanceAmount === 0 ? 'Unpaid' : (b.advanceAmount >= bAmount ? 'Fully Paid' : 'Partially Paid'));
                        switch (pStat) {
                          case 'Fully Paid':
                            return <span className="inline-block text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-mono border border-emerald-100">Fully Paid</span>;
                          case 'Partially Paid':
                            return <span className="inline-block text-[9px] font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded font-mono border border-amber-100">Partially Paid</span>;
                          case 'Unpaid':
                          default:
                            return <span className="inline-block text-[9px] font-bold text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded font-mono border border-rose-100">Unpaid</span>;
                        }
                      })()}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-1.5 pt-2">
                    <button
                      onClick={() => openGuestDetailsByBooking(b)}
                      className="flex-1 min-w-[70px] p-2 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 rounded text-luxury-brown-850 flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5 text-luxury-brown-500" /> View
                    </button>

                    {statusText !== 'Checked Out' && statusText !== 'Cancelled' && (
                      <button
                        onClick={() => handleOpenEditModal(b)}
                        className="flex-1 min-w-[70px] p-2 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 rounded text-luxury-brown-850 flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5 text-luxury-gold-500" /> Edit
                      </button>
                    )}

                    <button
                      onClick={() => handleGenerateOrViewInvoiceForBooking(b)}
                      className="flex-1 min-w-[70px] p-2 bg-luxury-brown-900 hover:bg-black text-luxury-gold-300 rounded flex items-center justify-center gap-1 text-[11px] font-bold cursor-pointer shadow-2xs"
                    >
                      <Receipt className="w-3.5 h-3.5 text-luxury-gold-400" />
                      <span>{invoices?.some(i => i.bookingId === b.id) ? "View Inv" : "Invoice"}</span>
                    </button>

                    <button
                      onClick={() => handlePrintCard(b)}
                      className="flex-1 min-w-[70px] p-2 bg-white border border-luxury-brown-200 hover:bg-luxury-beige-100 rounded text-luxury-brown-850 flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 text-luxury-brown-500" /> Print
                    </button>

                    {statusText === 'Advance Booking' && (
                      <button
                        onClick={() => onCheckIn(b)}
                        className="flex-1 min-w-[90px] p-2 bg-[color:var(--ds-accent-2,#C5A059)] hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" /> Check-In
                      </button>
                    )}

                    {statusText === 'Checked In' && (
                      <>
                        <button
                          onClick={() => handleOpenUpgradeModal(b)}
                          className="flex-1 min-w-[90px] p-2 bg-luxury-gold-500 hover:bg-luxury-gold-400 text-luxury-brown-950 font-bold rounded flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                          title="Upgrade guest room"
                        >
                          <ArrowUpRight className="w-3.5 h-3.5" /> Upgrade
                        </button>

                        <button
                          onClick={() => handleOpenCheckoutModal(b)}
                          className="flex-1 min-w-[90px] p-2 bg-luxury-brown-950 hover:bg-luxury-brown-850 text-white font-bold rounded flex items-center justify-center gap-1 text-[11px] cursor-pointer"
                        >
                          <UserX className="w-3.5 h-3.5 text-luxury-gold-300" /> Check-Out
                        </button>
                      </>
                    )}

                    <button
                      onClick={() => handleDeleteBooking(b)}
                      className="p-2 border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 rounded flex items-center justify-center gap-1 text-[11px] font-medium cursor-pointer"
                      title="Permanently Delete Booking"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <ListPager {...bookingsPager} label="bookings" />
        </>
      )}
      </div>
    </>
  );
}
