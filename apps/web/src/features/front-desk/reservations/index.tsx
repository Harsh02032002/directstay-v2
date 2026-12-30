import React from 'react';
import { GuestDeleteConfirmModal } from '../../guests/GuestDeleteConfirmModal';
import type { ReservationViewProps } from './types';
import { useReservations } from './hooks/useReservations';
import { createReservationInvoiceActions } from './utils/createReservationInvoiceActions';
import { createReservationFormActions } from './utils/createReservationFormActions';
import { createReservationRoomActions } from './utils/createReservationRoomActions';
import { createSaveReservation } from './utils/createSaveReservation';
import { useReservationLifecycle } from './hooks/useReservationLifecycle';
import { useReservationList } from './hooks/useReservationList';
import { createReservationPrintActions } from './utils/createReservationPrintActions';
import { createReservationPaymentActions } from './utils/createReservationPaymentActions';
import { useReservationPresentation } from './hooks/useReservationPresentation';
import ReservationHeader from './components/ReservationHeader';
import PendingApprovals from './components/PendingApprovals';
import ReservationFilters from './components/ReservationFilters';
import ReservationsList from './tabs/ReservationsList';
import ReservationsTable from './tabs/ReservationsTable';
import ReservationsGrid from './tabs/ReservationsGrid';
import ReservationPagination from './components/ReservationPagination';
import ReservationForm from './modals/ReservationForm';
import BookingConfirmation from './modals/BookingConfirmation';
import ReservationInvoice from './modals/ReservationInvoice';
import CancelReservation from './modals/CancelReservation';
import PaymentIssue from './modals/PaymentIssue';
import ReservationDetails from './drawers/ReservationDetails';
import ChangeRoom from './modals/ChangeRoom';
import RecordReservationPayment from './modals/RecordReservationPayment';
import MarkNoShow from './modals/MarkNoShow';
import ReservationCheckout from './modals/ReservationCheckout';
import DirtyRoomOverride from './modals/DirtyRoomOverride';
import HallBookingsList from '../../banquet/HallBookingsList';

export default function ReservationView(props: ReservationViewProps) {
  const state = useReservations(props);
  const invoiceActions = createReservationInvoiceActions(state);
  const formActions = createReservationFormActions(invoiceActions);
  const roomActions = createReservationRoomActions(formActions);
  const saveReservation = createSaveReservation(roomActions);
  const lifecycle = useReservationLifecycle(saveReservation);
  const reservationList = useReservationList(lifecycle);
  const printActions = createReservationPrintActions(reservationList);
  const paymentActions = createReservationPaymentActions(printActions);
  const model = useReservationPresentation(paymentActions);
  const {
    deleteGuestTarget, setDeleteGuestTarget, onCascadeDeleteGuest, hotelSettings, segmentFilter,
  } = model;

  return (
    <div className="space-y-5 print:space-y-0">
      {/* TOP HEADER BAR — MATCHING SCREENSHOT LAYOUT WITH DIRECTSTAY THEME */}
      <ReservationHeader model={model} />

      {/* Pending Hotel Approval Banner for Direct Guest Booking Link Requests */}
      <PendingApprovals model={model} />

      {/* VIEW SWITCHER + SEARCH + DATE RANGE + STATUS + SEGMENT + SORT TOOLBAR */}
      <ReservationFilters model={model} />

      {/* Hall bookings have no room, so they are listed here and not in the reservation rows below */}
      {segmentFilter === 'Event / Banquet' && <HallBookingsList hideWhenEmpty />}

      {/* ==================== 1. LIST VIEW (SCREENSHOT REFERENCE DESIGN IN DIRECTSTAY THEME) ==================== */}
      <ReservationsList model={model} />

      {/* ==================== 2. TABLE VIEW (COMPACT FINANCIAL & OPERATIONAL LEDGER) ==================== */}
      <ReservationsTable model={model} />

      {/* ==================== 3. GRID VIEW (RESPONSIVE DIRECTSTAY BOOKING CARDS) ==================== */}
      <ReservationsGrid model={model} />

      {/* ==================== BOTTOM PAGINATION BAR (MATCHING SCREENSHOT) ==================== */}
      <ReservationPagination model={model} />

      {/* Save Reservation Form Modular Dialog */}
      <ReservationForm model={model} />

      {/* WhatsApp Send Confirmation Modal */}
      <BookingConfirmation model={model} />

      {/* Official Invoice Preview & Print Modal */}
      <ReservationInvoice model={model} />

      {/* CANCEL & REFUND MODAL */}
      <CancelReservation model={model} />

      {/* PAYMENT FAILURE MODAL */}
      <PaymentIssue model={model} />

      {/* ==================== MODAL 1: RESERVATION DETAILS & FINANCIAL SETTLEMENT SUMMARY ==================== */}
      <ReservationDetails model={model} />

      {/* ==================== MODAL 2: ROOM CHANGE / GROUP ROOM REALLOCATION ==================== */}
      <ChangeRoom model={model} />

      {/* ==================== MODAL 3: RECORD RESERVATION PAYMENT / FOLIO RECEIPT ==================== */}
      <RecordReservationPayment model={model} />

      {/* ==================== MODAL 4: MARK NO-SHOW CONFIRMATION ==================== */}
      <MarkNoShow model={model} />

      {/* ==================== MODAL 5: DIRECT CHECK-OUT & FINAL SETTLEMENT ==================== */}
      <ReservationCheckout model={model} />

      {/* ==================== MODAL 6: HOUSEKEEPING DIRTY ROOM CHECK-IN GUARD ==================== */}
      <DirtyRoomOverride model={model} />

      <GuestDeleteConfirmModal
        target={deleteGuestTarget}
        onCancel={() => setDeleteGuestTarget(null)}
        onConfirm={(alsoRemoveGuestProfile) => {
          if (deleteGuestTarget && onCascadeDeleteGuest) {
            onCascadeDeleteGuest({
              bookingId: deleteGuestTarget.bookingId,
              checkinId: deleteGuestTarget.checkinId,
              bookingRef: deleteGuestTarget.bookingRef,
              guestName: deleteGuestTarget.guestName,
              mobile: deleteGuestTarget.mobile,
              roomNumbers: deleteGuestTarget.roomNumbers,
              hotelId: hotelSettings?.id,
              alsoRemoveGuestProfile,
            });
          }
          setDeleteGuestTarget(null);
        }}
      />
    </div>
  );
}
