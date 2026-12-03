import React from 'react';
import { X, Check, BedDouble, CalendarDays } from 'lucide-react';
import InvoiceConditionsModal from '../../billing/InvoiceConditionsModal';
import type { TodayBookingsViewProps } from './types';
import { useTodayBookings } from './hooks/useTodayBookings';
import { createBookingEditActions } from './utils/createBookingEditActions';
import { createCheckoutDraftActions } from './utils/createCheckoutDraftActions';
import { createCheckoutAction } from './utils/createCheckoutAction';
import { createInvoiceActions } from './utils/createInvoiceActions';
import { createRoomUpgradeActions } from './utils/createRoomUpgradeActions';
import BookingsHeader from './components/BookingsHeader';
import BookingsSummary from './components/BookingsSummary';
import RoomMatrix from './tabs/RoomMatrix';
import BookingsFilters from './components/BookingsFilters';
import BookingsList from './components/BookingsList';
import GuestDetails from './drawers/GuestDetails';
import EditBooking from './modals/EditBooking';
import ExpressCheckIn from './modals/ExpressCheckIn';
import CheckoutSettlement from './modals/CheckoutSettlement';
import InvoicePrintPreview from './modals/InvoicePrintPreview';
import DeleteBooking from './modals/DeleteBooking';
import UpgradeRoom from './modals/UpgradeRoom';
import FoodBill from './modals/FoodBill';

export default function TodayBookingsView(props: TodayBookingsViewProps) {
  const state = useTodayBookings(props);
  const bookingEdit = createBookingEditActions(state);
  const checkoutDraft = createCheckoutDraftActions(bookingEdit);
  const checkoutAction = createCheckoutAction(checkoutDraft);
  const invoiceActions = createInvoiceActions(checkoutAction);
  const model = createRoomUpgradeActions(invoiceActions);
  const {
    selectedPrintBooking, setDashboardMainTab, dashboardMainTab, upgradeSuccessToast,
    setUpgradeSuccessToast, isConditionsModalOpen, hotelSettings, onUpdateHotelSettings, onAddAuditLog,
    setIsConditionsModalOpen,
  } = model;

  return (
    <div className="space-y-6">
      {/* Fast Printed Registration Card (hidden on screen) */}
      {selectedPrintBooking && (
        <div className="print-only hidden p-8 bg-white text-black font-sans border border-gray-300" id="registration-print-template">
          <div className="border-b-2 border-luxury-brown-500 pb-3 mb-4 flex justify-between items-center">
            <div>
              <h1 className="text-xl font-serif font-bold text-gray-900">GRAND PAVILION BOUTIQUE HOTEL</h1>
              <p className="text-[10px] text-gray-500 font-mono uppercase tracking-wider">Fast-Track Registration Card</p>
            </div>
            <div className="text-right text-xs font-mono">
              <p>ID Reference: {selectedPrintBooking.id}</p>
              <p>Room Assigned: {selectedPrintBooking.roomNumber}</p>
            </div>
          </div>
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p><strong>Primary Occupant:</strong> {selectedPrintBooking.guestName}</p>
                <p><strong>Mobile No:</strong> {selectedPrintBooking.mobile}</p>
                <p><strong>Channel Source:</strong> {selectedPrintBooking.bookingSource}</p>
              </div>
              <div>
                <p><strong>Aadhaar / National ID:</strong> {selectedPrintBooking.aadhaarNumber}</p>
                <p><strong>Address:</strong> {selectedPrintBooking.address}</p>
                <p><strong>Stay Term:</strong> {selectedPrintBooking.checkInDate} to {selectedPrintBooking.checkOutDate} ({selectedPrintBooking.nights} nights)</p>
              </div>
            </div>
            <div className="border-t border-dashed pt-4 mt-6">
              <p className="text-[10px] text-gray-500 mb-8">I certify that the information details supplied above are accurate and legal. I agree to abide by the boutique guidelines and safety directives of Grand Pavilion.</p>
              <div className="flex justify-between items-center px-4">
                <div className="border-t border-black w-40 text-center pt-1 font-mono text-[10px]">Guest Signature</div>
                <div className="border-t border-black w-40 text-center pt-1 font-mono text-[10px]">Duty Reception Officer</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Operational Title Block */}
      <BookingsHeader model={model} />

      {/* High-Level PMS Metrics Grid (Same PMS Overview Style) */}
      <BookingsSummary model={model} />

      {/* 2 MAIN TABS BELOW STATS CARDS (Front Desk Dashboard Live Rack & Room Matrix - As Requested) */}
      <div className="flex flex-wrap items-center gap-2 border-b border-luxury-brown-200/60 pb-1.5 no-print">
        <button
          type="button"
          onClick={() => setDashboardMainTab('rack')}
          className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
            dashboardMainTab === 'rack'
              ? 'border-luxury-gold-500 bg-amber-50/80 text-luxury-brown-950 shadow-2xs font-extrabold'
              : 'border-transparent text-luxury-brown-500 hover:text-luxury-brown-900 hover:bg-luxury-beige-50'
          }`}
        >
          <BedDouble className="w-4 h-4 text-luxury-gold-500 shrink-0" />
          <span>Live Room Status Rack (Click Room for Booking Details or Quick Book)</span>
        </button>

        <button
          type="button"
          onClick={() => setDashboardMainTab('matrix')}
          className={`px-4 py-2.5 rounded-t-xl text-xs sm:text-sm font-bold flex items-center gap-2 border-b-2 transition cursor-pointer ${
            dashboardMainTab === 'matrix'
              ? 'border-luxury-gold-500 bg-amber-50/80 text-luxury-brown-950 shadow-2xs font-extrabold'
              : 'border-transparent text-luxury-brown-500 hover:text-luxury-brown-900 hover:bg-luxury-beige-50'
          }`}
        >
          <CalendarDays className="w-4 h-4 text-luxury-gold-500 shrink-0" />
          <span>Room Matrix (interactive calendar grid view)</span>
        </button>
      </div>

      {/* TAB CONTENT: ROOM MATRIX OR LIVE ROOM STATUS RACK */}
      <RoomMatrix model={model} />

      {/* PMS Advanced Filter Toolbar */}
      <BookingsFilters model={model} />

      {/* Booking PMS Data Table */}
      <BookingsList model={model} />

      {/* Guest Profile read-only Detailed Modal */}
      <GuestDetails model={model} />

      {/* COMPREHENSIVE EDIT BOOKING MODAL (PMS EDITOR) */}
      <EditBooking model={model} />

      {/* 1. EXPRESS CHECK-IN REGISTRATION MODAL */}
      <ExpressCheckIn model={model} />

      {/* 2. UNIFIED CHECKOUT & PAYMENT SETTLEMENT MODAL */}
      <CheckoutSettlement model={model} />

      {/* 3. AUTOMATED FINAL INVOICE PRINT PREVIEW MODAL */}
      <InvoicePrintPreview model={model} />

      {/* 4. PERMANENT DELETE BOOKING CONFIRMATION MODAL */}
      <DeleteBooking model={model} />

      {/* 5. ROOM UPGRADE & RELOCATION MODAL */}
      <UpgradeRoom model={model} />

      {/* SUCCESS TOAST NOTIFICATION BANNER */}
      {upgradeSuccessToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-luxury-brown-950 text-white border border-luxury-gold-500/40 p-4 rounded-2xl shadow-2xl flex items-center gap-3 animate-in slide-in-from-bottom duration-300 max-w-md">
          <div className="p-2 bg-emerald-500/20 rounded-xl border border-emerald-500/30 text-emerald-400">
            <Check className="w-5 h-5" />
          </div>
          <div className="flex-1 text-xs">
            <p className="font-serif font-bold text-luxury-gold-300 text-sm">Room Upgrade Complete</p>
            <p className="text-luxury-brown-200 mt-0.5 font-mono text-[11px] leading-relaxed">{upgradeSuccessToast}</p>
          </div>
          <button 
            onClick={() => setUpgradeSuccessToast(null)}
            className="text-white/60 hover:text-white p-1"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* QUICK FOOD BILL MODAL (Back-Dated Entry + 5% GST Option) */}
      <FoodBill model={model} />

      {isConditionsModalOpen && (
        <InvoiceConditionsModal
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          onAddAuditLog={onAddAuditLog}
          onClose={() => setIsConditionsModalOpen(false)}
        />
      )}
    </div>
  );
}
