import React from 'react';
import { Send, Check, Receipt, Mail } from 'lucide-react';
import { openWhatsAppChat } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';

export default function BookingConfirmation({ model }: { model: ScreenModel }) {
  const {
    showWhatsAppModal, savedBooking, setShowWhatsAppModal, setSavedBooking, handleGenerateOrViewInvoice,
    hotelSettings, handleSendBookingEmailAction,
  } = model;

  return (
    <>
      {showWhatsAppModal && savedBooking && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-emerald-500/20 shadow-2xl max-w-sm w-full overflow-hidden p-6 space-y-4">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto text-emerald-600">
                <Check className="w-6 h-6" />
              </div>
              <h3 className="text-base font-serif font-semibold text-luxury-brown-950">Booking Confirmed & Saved!</h3>
              <p className="text-xs text-luxury-brown-500">
                Booking ID: <strong className="font-mono text-luxury-brown-900">{savedBooking.id}</strong> has been saved.
              </p>
            </div>

            <div className="bg-emerald-50/50 rounded-xl p-3.5 border border-emerald-100 space-y-2 text-xs text-luxury-brown-800">
              <p><strong>Guest:</strong> {savedBooking.guestName}</p>
              <p><strong>Mobile:</strong> {savedBooking.mobile}</p>
              <p><strong>Room Type:</strong> {savedBooking.roomType}</p>
              <p><strong>Stay Term:</strong> {savedBooking.checkInDate} to {savedBooking.checkOutDate}</p>
              <p><strong>Room Price:</strong> ₹{Number(savedBooking.bookingAmount || 0).toLocaleString()}</p>
              {(savedBooking.gstAmount || 0) > 0 && (
                <p><strong>GST ({savedBooking.gstRate || 0}%):</strong> ₹{Number(savedBooking.gstAmount || 0).toLocaleString()}</p>
              )}
              <p><strong>Total Payable:</strong> ₹{((savedBooking.bookingAmount || 0) + (savedBooking.gstAmount || 0)).toLocaleString()}</p>
              <p><strong>Advance Amount:</strong> ₹{Number(savedBooking.advanceAmount || 0).toLocaleString()} ({savedBooking.paymentMethod})</p>
              <p><strong>Pending Balance:</strong> <span className="font-mono font-bold text-rose-600">₹{Math.max(0, ((savedBooking.bookingAmount || 0) + (savedBooking.gstAmount || 0)) - savedBooking.advanceAmount).toLocaleString()}</span></p>
            </div>

            <button
              onClick={() => {
                const bkg = savedBooking;
                setShowWhatsAppModal(false);
                setSavedBooking(null);
                handleGenerateOrViewInvoice(bkg);
              }}
              className="w-full py-2.5 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#B0862B] !text-[color:var(--ds-primary,#17120F)] font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 border border-[color:var(--ds-accent,#C49A3A)] cursor-pointer"
            >
              <Receipt className="w-4 h-4 text-[color:var(--ds-primary,#17120F)]" /> Generate & View Official Invoice
            </button>

            <button
              onClick={() => {
                const totalPay = (savedBooking.bookingAmount || 0) + (savedBooking.gstAmount || 0);
                const pending = Math.max(0, totalPay - savedBooking.advanceAmount);
                const message = `Hello *${savedBooking.guestName}*,\n\n` +
                  `Your reservation at *${hotelSettings?.name || 'Grand Pavilion'}* is confirmed! 🎉\n\n` +
                  `*Booking Details:*\n` +
                  `• Booking ID: ${savedBooking.id}\n` +
                  `• Room Type: ${savedBooking.roomType}\n` +
                  `• Stay Timeline: ${savedBooking.checkInDate} to ${savedBooking.checkOutDate} (${savedBooking.nights} nights)\n\n` +
                  `*Billing Summary:*\n` +
                  `• Booking Price: ₹${savedBooking.bookingAmount}\n` +
                  ((savedBooking.gstAmount || 0) > 0 ? `• GST (${savedBooking.gstRate || 0}%): ₹${savedBooking.gstAmount}\n` : '') +
                  `• Total Payable: ₹${totalPay}\n` +
                  `• Advance Amount Paid: ₹${savedBooking.advanceAmount} via ${savedBooking.paymentMethod}\n` +
                  `• Pending Amount: ₹${pending}\n\n` +
                  `Thank you for choosing us! We look forward to welcoming you soon.\n\n` +
                  `_Sent from Hotel Booking Desk_`;
                openWhatsAppChat(savedBooking.mobile, message);
              }}
              className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" /> Send WhatsApp Confirmation
            </button>

            <button
              type="button"
              onClick={() => {
                void handleSendBookingEmailAction(savedBooking, 'booking_confirmation', true);
              }}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <Mail className="w-4 h-4" /> Send Email Confirmation
            </button>

            <button
              onClick={() => {
                setShowWhatsAppModal(false);
                setSavedBooking(null);
              }}
              className="w-full py-2 border border-luxury-brown-200 hover:bg-luxury-beige-100 text-luxury-brown-700 text-xs rounded-xl transition-colors font-medium cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
