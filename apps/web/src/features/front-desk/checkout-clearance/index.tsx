import React from 'react';
import { X, FileText, CheckCircle2, LogOut } from 'lucide-react';
import { useCheckoutClearance } from './hooks/useCheckoutClearance';
import type { CheckoutClearanceModalProps } from './types';
import StaySummary from './components/StaySummary';
import CheckoutCharges from './forms/CheckoutCharges';
import BillAdjustments from './forms/BillAdjustments';
import SplitBillSettlement from './forms/SplitBillSettlement';
import FinalPayment from './forms/FinalPayment';

// The modal returns early when there is no booking. Hooks must not run after an early return (React requires the
// same hooks on every render), so the early return lives in this wrapper and the hooks in the body below. Before
// this split, a booking that disappeared while the modal was open (e.g. via live sync) crashed the screen.
export default function CheckoutClearanceModal(props: CheckoutClearanceModalProps) {
  if (!props.booking) return null;
  return <CheckoutClearanceModalBody {...props} />;
}

function CheckoutClearanceModalBody(props: CheckoutClearanceModalProps) {
  const model = useCheckoutClearance(props);
  const {
    bookingNo, guestName, guestMobile, roomDisplay, onClose, onPreviewInvoice, booking, safeRoomNumbers,
    existingServices, addedServices, extrasTotal, discount, isGstEnabled, activeGstRate, gstAmount,
    grandTotal, remainingAfterCollection, allowCreditCheckout, handleConfirmCheckout,
  } = model;

  return (
    <div className="fixed inset-0 z-[72] overflow-y-auto flex items-center justify-center bg-black/70 backdrop-blur-xs p-3 md:p-4">
      <div className="relative bg-white rounded-2xl border-2 border-[color:var(--ds-accent,#C49A3A)] shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="bg-[color:var(--ds-primary,#17120F)] text-white p-4 sm:p-5 flex justify-between items-center border-b border-[color:var(--ds-accent,#C49A3A)]/30">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-[#D92D4B]/20 border border-[#D92D4B]/40 rounded-xl text-[#FF6B84] shrink-0">
              <LogOut className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-serif font-bold text-[color:var(--ds-accent-light,#E0BD6B)] flex items-center gap-2">
                Check-Out Confirmation & Room Clearance
              </h3>
              <p className="text-[11px] text-slate-300 font-mono">
                Booking #{bookingNo} • {guestName} {guestMobile ? `(${guestMobile})` : ''} • Room {roomDisplay}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs text-[#263449]">
          <StaySummary model={model} />

          <CheckoutCharges model={model} />

          <BillAdjustments model={model} />

          <SplitBillSettlement model={model} />

          <FinalPayment model={model} />
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() =>
              onPreviewInvoice({
                ...booking,
                roomNumbers: safeRoomNumbers,
                otherServices: [...existingServices, ...addedServices],
                otherServicesTotal: extrasTotal,
                discountAmount: discount,
                gstInvoice: isGstEnabled,
                taxRate: activeGstRate,
                taxAmount: gstAmount,
                totalPayable: grandTotal,
                customerName: model.guestDetails.guestName || booking.customerName,
                companyName: model.guestDetails.companyName,
                companyGst: model.guestDetails.gstNumber,
                address: model.guestDetails.address,
                checkOutDate: model.coCheckOutDate || booking.checkOutDate,
              })
            }
            className="px-4 py-2.5 rounded-xl border border-[color:var(--ds-accent,#C49A3A)] bg-[#FDF8ED] hover:bg-amber-100 text-[color:var(--ds-primary,#17120F)] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-4 h-4 text-[color:var(--ds-accent,#C49A3A)]" />
            Preview Final GST Invoice
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 border border-slate-300 rounded-xl font-bold text-slate-700 bg-white hover:bg-slate-100 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={remainingAfterCollection > 0 && !allowCreditCheckout}
              onClick={handleConfirmCheckout}
              className="px-5 py-2.5 bg-[#15805D] hover:bg-[#11694B] disabled:opacity-50 text-white font-extrabold rounded-xl shadow-md text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Confirm Check-Out & Generate Final Invoice
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
