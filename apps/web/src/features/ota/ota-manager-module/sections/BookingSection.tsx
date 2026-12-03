import React from 'react';
import { X } from 'lucide-react';
import { formatCurrency, formatDate } from '../../../../shared/lib/formatters';
import { useOtaManagerModule } from '../context';

export const BookingSection: React.FC = () => {
  const {
    viewingBooking,
    setViewingBooking,
  } = useOtaManagerModule();
  return (
    <>
{viewingBooking && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-end p-0">
          <div className="bg-white w-full max-w-md h-full shadow-2xl flex flex-col justify-between animate-slide-left">
            <div className="p-6 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <span className="px-2 py-0.5 rounded bg-amber-500 text-slate-950 font-black text-[10px] uppercase">
                  {viewingBooking.source}
                </span>
                <h3 className="text-lg font-black text-white mt-1">{viewingBooking.bookingNo}</h3>
                <div className="text-xs text-slate-400 font-mono">
                  Ref ID: {viewingBooking.sourceBookingId || viewingBooking.id}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Guest Information</span>
                <div className="font-bold text-sm text-slate-900">{viewingBooking.customerName}</div>
                <div className="text-slate-600 font-mono">
                  Mobile: +91 {viewingBooking.mobile || 'Protected'}
                </div>
                <div className="text-slate-600">
                  Guests: {viewingBooking.guests?.length || viewingBooking.adults || 2} Pax
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Reservation Dates</span>
                <div className="flex items-center justify-between text-slate-800 font-bold">
                  <span>Check-In:</span>
                  <span className="font-mono">{formatDate(viewingBooking.checkInDate)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-800 font-bold">
                  <span>Check-Out:</span>
                  <span className="font-mono">{formatDate(viewingBooking.checkOutDate)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-800 font-bold">
                  <span>Assigned Room:</span>
                  <span className="font-black text-amber-700">
                    Room {viewingBooking.roomNumbers?.join(', ')}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2">
                <span className="text-[10px] font-bold text-amber-800 uppercase">Financial Breakdown</span>
                <div className="flex items-center justify-between text-amber-950 font-bold">
                  <span>Total Payable:</span>
                  <span className="text-sm font-black">{formatCurrency(viewingBooking.totalPayable)}</span>
                </div>
                <div className="flex items-center justify-between text-amber-800 text-[11px]">
                  <span>Estimated OTA Commission (15%):</span>
                  <span>{formatCurrency((viewingBooking.totalPayable * 15) / 100)}</span>
                </div>
                <div className="flex items-center justify-between text-emerald-800 font-bold text-xs pt-1 border-t border-amber-200">
                  <span>Estimated Net Payout:</span>
                  <span>{formatCurrency(viewingBooking.totalPayable * 0.85)}</span>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setViewingBooking(null)}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
              >
                Close Drawer
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
