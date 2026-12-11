import React from 'react';
import InvoiceConditionsModal from '.././InvoiceConditionsModal';
import { Receipt } from 'lucide-react';
import type { InvoiceViewProps } from './types';
import { useInvoices } from './hooks/useInvoices';
import { useInvoiceCheckout } from './hooks/useInvoiceCheckout';
import { useInvoiceEditing } from './hooks/useInvoiceEditing';
import { createSaveInvoice } from './utils/createSaveInvoice';
import { createBookingInvoiceActions } from './utils/createBookingInvoiceActions';
import InvoicePrintLayout from './components/InvoicePrintLayout';
import InvoiceFilters from './components/InvoiceFilters';
import InvoicesTable from './components/InvoicesTable';
import InvoiceDetails from './drawers/InvoiceDetails';
import CheckoutInvoice from './modals/CheckoutInvoice';
import CreateInvoice from './modals/CreateInvoice';
import EditInvoice from './modals/EditInvoice';

export default function InvoiceView(props: InvoiceViewProps) {
  const state = useInvoices(props);
  const checkout = useInvoiceCheckout(state);
  const editing = useInvoiceEditing(checkout);
  const saveInvoice = createSaveInvoice(editing);
  const model = createBookingInvoiceActions(saveInvoice);
  const {
    isConditionsModalOpen, hotelSettings, onUpdateHotelSettings, onAddAuditLog, setIsConditionsModalOpen,
    setIsSeparateInvoiceMode, setSeparateParentInvoice, setSelectedBookingForNewInvId, setNewInvGuestName,
    setNewInvMobile, setNewInvRoomNumber, setNewInvRoomCharges, setNewInvDiscount, setNewInvAdvancePaid,
    setNewInvGstRate, configuredDefaultGst, setIsBookingInvoiceModalOpen, notification,
  } = model;

  return (
    <div className="space-y-6">
      {/* PRINTABLE COMPLIANT INVOICE */}
      <InvoicePrintLayout model={model} />

      {isConditionsModalOpen && (
        <InvoiceConditionsModal
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          onAddAuditLog={onAddAuditLog}
          onClose={() => setIsConditionsModalOpen(false)}
        />
      )}

      {/* VIEW HEADER */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b border-luxury-brown-100 pb-4 no-print gap-3">
        <div>
          <span className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold block mb-1">Invoices & Billing Hub</span>
          <h1 className="text-2xl font-serif text-luxury-brown-950 font-semibold tracking-wide flex items-center gap-2">
            <Receipt className="w-6 h-6 text-[#9E2A2B]" /> Hotel Bill & GST Invoice Center
          </h1>
          <p className="text-xs text-luxury-brown-500">
            View, edit, print, and download all generated hotel GST invoices. Completing Check-Out automatically generates the guest's final invoice and opens it here.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setIsSeparateInvoiceMode(false);
              setSeparateParentInvoice(null);
              setSelectedBookingForNewInvId('');
              setNewInvGuestName('');
              setNewInvMobile('');
              setNewInvRoomNumber('');
              setNewInvRoomCharges(0);
              setNewInvDiscount(0);
              setNewInvAdvancePaid(0);
              setNewInvGstRate(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
              setIsBookingInvoiceModalOpen(true);
            }}
            className="px-4 py-2.5 bg-[#263449] hover:bg-[#1a2433] text-white font-bold rounded-xl text-xs transition-all shadow-md flex items-center gap-1.5 cursor-pointer whitespace-nowrap active:scale-95"
          >
            <Receipt className="w-4 h-4 text-[color:var(--ds-accent-light,#E0BD6B)]" /> + Generate New / Separate Invoice
          </button>
        </div>
      </div>

      {notification && (
        <div className="bg-luxury-brown-900 text-luxury-gold-300 p-3.5 rounded-xl border border-luxury-gold-500/20 text-xs text-center font-semibold font-mono animate-bounce no-print">
          🛎️ Notification Feed: {notification}
        </div>
      )}

      {/* FILTERS & CATEGORIES */}
      <InvoiceFilters model={model} />

      {/* INVOICES LIST & PREVIEW GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start no-print">
        
        {/* Left Side: Invoice List (Full width when no bill is open, 7 Cols when viewing bill) */}
      <InvoicesTable model={model} />

        {/* Right Side: Invoice Visual Inspection (Only shown when View Bill is clicked) */}
      <InvoiceDetails model={model} />
      </div>

      {/* FULL OUT CHECKOUT & SETTLEMENT MODAL */}
      <CheckoutInvoice model={model} />

      {/* GENERATE INVOICE FOR BOOKING MODAL */}
      <CreateInvoice model={model} />

      {/* EDIT EXISTING INVOICE MODAL */}
      <EditInvoice model={model} />

    </div>
  );
}
