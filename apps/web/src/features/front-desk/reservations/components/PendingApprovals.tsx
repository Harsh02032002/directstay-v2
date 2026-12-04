import React from 'react';
import { Check, X, Edit } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function PendingApprovals({ model }: { model: ScreenModel }) {
  const {
    pendingApprovalBookings, setStatusFilter, statusFilter, handleEditClick, handleApprovePendingBooking,
    handleRejectPendingBooking,
  } = model;

  return (
    <>
      {pendingApprovalBookings.length > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 shadow-sm space-y-3 no-print">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider font-extrabold text-amber-800 bg-amber-200/70 px-2.5 py-0.5 rounded-full">
                Action Required • {pendingApprovalBookings.length} Direct Guest Booking{pendingApprovalBookings.length > 1 ? 's' : ''} Pending Hotel Approval
              </span>
              <h3 className="text-sm font-serif font-bold text-luxury-brown-950 mt-1">
                Guests have submitted booking / self check-in requests via your Hotel Booking Link. Approve or Reject below:
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'Pending' ? 'All' : 'Pending')}
              className="px-3 py-1.5 rounded-xl bg-luxury-brown-900 text-luxury-gold-300 text-xs font-mono font-bold cursor-pointer shrink-0"
            >
              {statusFilter === 'Pending' ? 'Show All Bookings' : `Filter Pending (${pendingApprovalBookings.length})`}
            </button>
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3.5">
            {pendingApprovalBookings.map(pbk => (
              <div
                key={pbk.id}
                className="bg-white border-2 border-amber-300/80 rounded-xl p-4 shadow-sm flex flex-col justify-between gap-3 hover:border-amber-400 transition-all"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2 border-b border-amber-100 pb-2.5">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <strong className="font-serif text-base text-luxury-brown-950">{pbk.guestName}</strong>
                        <span className="font-mono text-xs font-bold text-luxury-gold-700 bg-luxury-gold-50 px-2 py-0.5 rounded border border-luxury-gold-200">
                          {pbk.mobile}
                        </span>
                      </div>
                      {pbk.email && (
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5">{pbk.email}</p>
                      )}
                    </div>
                    <span className="font-mono text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 px-2 py-0.5 rounded-md shrink-0">
                      {pbk.id}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
                    <span className="bg-luxury-brown-900 text-luxury-gold-300 px-2 py-1 rounded-md font-bold">
                      Room {pbk.roomNumber} ({pbk.roomType})
                    </span>
                    <span className="bg-slate-100 text-slate-800 px-2 py-1 rounded-md font-semibold">
                      {pbk.checkInDate} → {pbk.checkOutDate} ({pbk.nights}N)
                    </span>
                    <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 px-2 py-1 rounded-md font-bold">
                      Advance: ₹{(pbk.advanceAmount || 0).toLocaleString()} {pbk.paymentMethod ? `via ${pbk.paymentMethod}` : ''}
                    </span>
                  </div>

                  {pbk.notes && (
                    <div className="text-xs bg-amber-50/70 border border-amber-200/60 rounded-lg p-2 text-luxury-brown-900 leading-relaxed">
                      <span className="font-bold text-amber-900">Request Notes:</span> {pbk.notes}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-amber-100">
                  <button
                    type="button"
                    onClick={() => handleEditClick(pbk)}
                    className="px-3 py-1.5 rounded-lg bg-luxury-gold-100 hover:bg-luxury-gold-200 text-luxury-brown-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer border border-luxury-gold-400 transition-colors shadow-2xs"
                    title="Edit Pending Booking details (dates, room, advance, etc.)"
                  >
                    <Edit className="w-3.5 h-3.5 text-luxury-gold-800" />
                    <span>Edit Booking</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApprovePendingBooking(pbk)}
                    className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <Check className="w-4 h-4" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectPendingBooking(pbk)}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer shadow-xs transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
