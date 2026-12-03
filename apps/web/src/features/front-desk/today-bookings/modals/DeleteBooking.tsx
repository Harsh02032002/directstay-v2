import React from 'react';
import { Trash2 } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function DeleteBooking({ model }: { model: ScreenModel }) {
  const {
    bookingToDelete, setBookingToDelete, confirmDeleteBooking,
  } = model;

  return (
    <>
      {bookingToDelete && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 no-print animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl max-w-md w-full border border-rose-500/20 overflow-hidden shadow-2xl animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="bg-rose-950 p-4 text-white flex justify-between items-center border-b border-rose-500/20">
              <div className="flex items-center gap-2">
                <Trash2 className="w-4.5 h-4.5 text-rose-300" />
                <h3 className="text-xs font-serif font-bold text-rose-200">
                  Confirm Permanent Reservation Deletion
                </h3>
              </div>
              <button 
                onClick={() => setBookingToDelete(null)}
                className="text-white/80 hover:text-white transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-3.5 text-xs text-luxury-brown-950">
              <p className="font-medium text-[13px] leading-relaxed">
                Are you absolutely sure you want to permanently delete the reservation record for <strong className="text-luxury-brown-900">{bookingToDelete.guestName}</strong>?
              </p>
              
              <div className="bg-rose-50 p-3 rounded-lg border border-rose-100/70 space-y-1.5 font-mono text-[11px] text-rose-950">
                <p>• <strong className="text-rose-900">Booking ID:</strong> {bookingToDelete.id}</p>
                <p>• <strong className="text-rose-900">Assigned Suite:</strong> Suite {bookingToDelete.roomNumber} ({bookingToDelete.roomType})</p>
                <p>• <strong className="text-rose-900">Duration:</strong> {bookingToDelete.checkInDate} to {bookingToDelete.checkOutDate}</p>
                <p>• <strong className="text-rose-900">Advance Paid:</strong> ₹{Number(bookingToDelete.advanceAmount || 0).toLocaleString()}</p>
              </div>

              <p className="text-rose-600 font-semibold leading-normal">
                ⚠️ WARNING: This action is completely irreversible. Deleting this record will also release the assigned room unit and remove any active check-in stay profiles matching this ID.
              </p>
            </div>

            {/* Modal Footer */}
            <div className="bg-rose-50/50 p-4 border-t border-rose-100 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={confirmDeleteBooking}
                className="px-4.5 py-2.5 bg-rose-700 hover:bg-rose-600 text-white font-serif font-bold rounded-lg transition shadow-md cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" /> Yes, Permanently Delete
              </button>
              <button
                type="button"
                onClick={() => setBookingToDelete(null)}
                className="px-4.5 py-2.5 border border-luxury-brown-200 bg-white text-luxury-brown-850 hover:bg-luxury-beige-100 rounded-lg transition cursor-pointer"
              >
                Cancel Keep Record
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
