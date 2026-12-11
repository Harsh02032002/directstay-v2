import React from 'react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { invoiceRecordToPrintHtml } from '@directstay/shared/print/pdfDownload';
import { openPrintWindow } from '@directstay/shared/print/printDocument';
import { X, Check, Sparkles, Printer, UtensilsCrossed } from 'lucide-react';
import type { EditCheckoutModalProps } from './types';
import { useEditCheckout } from './hooks/useEditCheckout';
import { createCheckoutRevisionHandler } from './utils/saveCheckoutRevision';
import GuestInformation from './forms/GuestInformation';
import StayTariff from './forms/StayTariff';
import ExtraCharges from './forms/ExtraCharges';
import CheckoutPayments from './forms/CheckoutPayments';
import BillSummary from './components/BillSummary';

export default function EditCheckoutModal(props: EditCheckoutModalProps) {
  const model = useEditCheckout(props);
  const handleSave = createCheckoutRevisionHandler(model);
  const {
    editGuestName, guest, onClose, liveCalc, existingStayInv, editCheckInDate, editCheckOutDate,
    editGstMode, editDiscount, hotelSettings, matchedBooking, isSaving,
  } = model;

  return (
    <div className="fixed inset-0 bg-black/65 backdrop-blur-xs z-[70] flex items-center justify-center p-3 sm:p-5 overflow-y-auto no-print">
      <div className="bg-white rounded-2xl max-w-4xl w-full border border-[color:var(--ds-accent,#C49A3A)]/50 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-[color:var(--ds-primary,#17120F)] to-[#2B211A] text-white px-5 py-4 flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[color:var(--ds-accent,#C49A3A)]/20 border border-[color:var(--ds-accent,#C49A3A)]/50 flex items-center justify-center text-[#F2CF88]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#E8BD6F] font-bold block">
                Post Check-Out Settlement &amp; Folio Editor
              </span>
              <h3 className="text-base font-serif font-bold text-white" style={{ color: '#FFFFFF' }}>
                Edit Check-Out — {editGuestName || guest.guestName} (Room {guest.roomNumber})
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSave} className="p-5 space-y-5 overflow-y-auto flex-1">
          <GuestInformation model={model} />

          <StayTariff model={model} />

          <ExtraCharges model={model} />

          <CheckoutPayments model={model} />

          <BillSummary model={model} />

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-200">
            <div className="flex flex-wrap items-center gap-2">
              {liveCalc.charges.some(c => c.kind === 'food') && (
                <button
                  type="button"
                  onClick={() => {
                    const invToPrint = {
                      ...(existingStayInv || {}),
                      id: existingStayInv?.id || `INV-TEMP-${guest.id}`,
                      invoiceNumber: existingStayInv?.invoiceNumber || 'TEMP',
                      bookingId: guest.id,
                      hotelId: guest.hotelId,
                      roomNumber: guest.roomNumber,
                      guestName: editGuestName.trim() || guest.guestName,
                      checkInDate: editCheckInDate || guest.checkInDate,
                      checkOutDate: editCheckOutDate,
                      nights: liveCalc.nights,
                      isWithoutGst: editGstMode === 'non_gst',
                      gstRate: editGstMode === 'non_gst' ? 0 : liveCalc.gstRate,
                      discount: r2(Math.max(0, Number(editDiscount) || 0)),
                      subtotal: liveCalc.bill.subtotal,
                      taxAmount: liveCalc.bill.totalTax,
                      totalAmount: liveCalc.grandTotal,
                      paidAmount: liveCalc.totalPaid,
                      pendingAmount: liveCalc.balanceDue,
                      taxRows: liveCalc.bill.taxRows,
                      billEngine: 'v2',
                      ledgerLines: liveCalc.bill.lines,
                    };
                    openPrintWindow(invoiceRecordToPrintHtml(invToPrint as any, hotelSettings, guest, matchedBooking, 'food_only'));
                  }}
                  className="px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 hover:bg-amber-100 text-xs font-bold text-amber-900 cursor-pointer flex items-center gap-1.5 shadow-2xs"
                  title="Print Separate Food & Beverage Bill"
                >
                  <UtensilsCrossed className="w-3.5 h-3.5 text-amber-700" /> Print Separate Food Bill
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  const invToPrint = {
                    ...(existingStayInv || {}),
                    id: existingStayInv?.id || `INV-TEMP-${guest.id}`,
                    invoiceNumber: existingStayInv?.invoiceNumber || 'TEMP',
                    bookingId: guest.id,
                    hotelId: guest.hotelId,
                    roomNumber: guest.roomNumber,
                    guestName: editGuestName.trim() || guest.guestName,
                    checkInDate: editCheckInDate || guest.checkInDate,
                    checkOutDate: editCheckOutDate,
                    nights: liveCalc.nights,
                    isWithoutGst: editGstMode === 'non_gst',
                    gstRate: editGstMode === 'non_gst' ? 0 : liveCalc.gstRate,
                    discount: r2(Math.max(0, Number(editDiscount) || 0)),
                    subtotal: liveCalc.bill.subtotal,
                    taxAmount: liveCalc.bill.totalTax,
                    totalAmount: liveCalc.grandTotal,
                    paidAmount: liveCalc.totalPaid,
                    pendingAmount: liveCalc.balanceDue,
                    taxRows: liveCalc.bill.taxRows,
                    billEngine: 'v2',
                    ledgerLines: liveCalc.bill.lines,
                  };
                  openPrintWindow(invoiceRecordToPrintHtml(invToPrint as any, hotelSettings, guest, matchedBooking, 'room_only'));
                }}
                className="px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer flex items-center gap-1.5 shadow-2xs"
                title="Print Room Charges Only"
              >
                <Printer className="w-3.5 h-3.5 text-slate-600" /> Print Room Bill
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSaving}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer disabled:opacity-60"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-[#F6DE98] hover:bg-[#E8CE84] border-2 border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
              >
                <Check className="w-4 h-4 text-[color:var(--ds-accent-dark,#8B691E)]" /> {isSaving ? 'Saving Revision...' : 'Save Edited Check-Out & Sync Report'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
