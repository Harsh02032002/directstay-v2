import React from 'react';
import { GuestDeleteConfirmModal } from '../../guests/GuestDeleteConfirmModal';
import TodayBookingsView from '../TodayBookingsView';
import CheckInFormView from '../CheckInFormView';
import CalendarBookingView from '../CalendarBookingView';
import DeletedFolderView from '../../recycle-bin/DeletedFolderView';
import TravelAgentManagerView from '../TravelAgentManagerView';
import InvoiceView from '../../billing/InvoiceView';
import InvoiceConditionsModal from '../../billing/InvoiceConditionsModal';
import EditCheckoutModal from '../EditCheckoutModal';
import PolicyManager from '../../settings/PolicyManager';
import DocumentPreviewBody, { printPreviewElement } from '../../../shared/ui/DocumentPreviewBody';
import { Printer, X } from 'lucide-react';
import type { FrontDeskViewProps } from './types';
import { useFrontDesk } from './hooks/useFrontDesk';
import { useCheckoutConfirmation } from './hooks/useCheckoutConfirmation';
import { createCheckoutChargeActions } from './utils/createCheckoutChargeActions';
import { createFinalizeCheckout } from './utils/createFinalizeCheckout';
import { createUndoCheckout } from './utils/createUndoCheckout';
import { createInHouseEditActions } from './utils/createInHouseEditActions';
import { createSaveInHouseGuest } from './utils/createSaveInHouseGuest';
import { useFrontDeskServiceState } from './hooks/useFrontDeskServiceState';
import { createWaterBottleActions } from './utils/createWaterBottleActions';
import { selectFrontDeskGuests } from './utils/selectFrontDeskGuests';
import Reservations from './tabs/Reservations';
import PreArrival from './tabs/PreArrival';
import InHouse from './tabs/InHouse';
import Departures from './tabs/Departures';
import GuestServices from './tabs/GuestServices';
import GuestDocuments from './tabs/GuestDocuments';
import Reports from './tabs/Reports';
import AddService from './modals/AddService';
import AllocateService from './modals/AllocateService';
import WaterBottle from './modals/WaterBottle';
import GuestRegistrationCard from './modals/GuestRegistrationCard';
import EditInHouseGuest from './modals/EditInHouseGuest';
import ConfirmCheckout from './modals/ConfirmCheckout';

export default function FrontDeskView(props: FrontDeskViewProps) {
  const state = useFrontDesk(props);
  const checkoutConfirmation = useCheckoutConfirmation(state);
  const checkoutCharges = createCheckoutChargeActions(checkoutConfirmation);
  const finalizeCheckout = createFinalizeCheckout(checkoutCharges);
  const undoCheckout = createUndoCheckout(finalizeCheckout);
  const inHouseEdit = createInHouseEditActions(undoCheckout);
  const saveInHouseGuest = createSaveInHouseGuest(inHouseEdit);
  const services = useFrontDeskServiceState(saveInHouseGuest);
  const waterBottleActions = createWaterBottleActions(services);
  const model = selectFrontDeskGuests(waterBottleActions);
  const {
    currentSubTab, rooms, bookings, checkins, staff, invoices, hotelSettings, onUpdateHotelSettings,
    handleTriggerCheckIn, handleTriggerCheckOut, onUpdateBookings, onUpdateCheckins, onUpdateRooms,
    onUpdateInvoices, onAddAuditLog, onMoveToDeletedFolder, onSelectSubTab, setPrefillForReservation,
    waterBottles, onUpdateWaterBottles, posOrders, inventoryProducts, onUpdateInventoryProducts,
    inventoryStockMovements, onUpdateInventoryMovements, setSelectedBookingForCheckin, currentRole,
    loggedInUser, travelAgents, onUpdateTravelAgents, selectedBookingForCheckin, checkInFormTargetGuest,
    checkInFormReadOnly, setCheckInFormTargetGuest, setCheckInFormReadOnly, selectedBookingForInvoice,
    setSelectedBookingForInvoice, agentCommissionPayments, onUpdateAgentCommissionPayments, deletedItems,
    onRestoreDeletedItem, onPermanentDelete, policies, onUpdatePolicies, viewingDocument,
    setViewingDocument, editingCheckedOutGuest, setEditingCheckedOutGuest, isConditionsModalOpen,
    setIsConditionsModalOpen, deleteGuestTarget, setDeleteGuestTarget, onCascadeDeleteGuest,
    selectedHotelId,
  } = model;

  return (
    <div className="space-y-6">
      {/* 🏨 DYNAMIC FRONT DESK VIEW SECTIONS */}

      {/* 1. DASHBOARD SUB-TAB */}
      {currentSubTab === 'dashboard' && (
        <TodayBookingsView
          rooms={rooms}
          bookings={bookings}
          checkins={checkins}
          staff={staff}
          invoices={invoices}
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          onCheckIn={handleTriggerCheckIn}
          onCheckOut={handleTriggerCheckOut}
          onUpdateBookings={onUpdateBookings}
          onUpdateCheckins={onUpdateCheckins}
          onUpdateRooms={onUpdateRooms}
          onUpdateInvoices={onUpdateInvoices}
          onAddAuditLog={onAddAuditLog}
          onMoveToDeletedFolder={onMoveToDeletedFolder}
        />
      )}

      {/* 1B. ROOM CALENDAR MATRIX SUB-TAB */}
      {(currentSubTab === 'calendar' || currentSubTab === 'matrix') && (
        <div className="bg-white border border-luxury-brown-100 rounded-2xl p-6 shadow-sm">
          <CalendarBookingView
            rooms={rooms}
            bookings={bookings}
            setActiveTab={(tab) => onSelectSubTab(tab === 'frontDesk' ? 'checkin' : tab)}
            setFrontDeskSubTab={onSelectSubTab}
            onUpdateBookings={onUpdateBookings}
            onUpdateRooms={onUpdateRooms}
            onAddAuditLog={onAddAuditLog}
            onOpenAdvanceBooking={(prefill) => {
              setPrefillForReservation(prefill);
              onSelectSubTab('checkin');
            }}
          />
        </div>
      )}

      {/* 2. ADVANCE BOOKINGS & RESERVATION LIST SUB-TAB */}
      <Reservations model={model} />

      {/* 2B. PRE-ARRIVAL DESK SUB-TAB */}
      <PreArrival model={model} />

      {/* 3. WALK-IN BOOKING SUB-TAB (Unified to New Check-In Form) */}
      {currentSubTab === 'walkin' && (
        <CheckInFormView
          waterBottles={waterBottles}
          onUpdateWaterBottles={onUpdateWaterBottles}
          posOrders={posOrders}
          inventoryProducts={inventoryProducts}
          onUpdateInventoryProducts={onUpdateInventoryProducts}
          inventoryStockMovements={inventoryStockMovements}
          onUpdateInventoryMovements={onUpdateInventoryMovements}
          mode="checkin"
          onSwitchTab={(t) => onSelectSubTab(t)}
          bookings={bookings}
          rooms={rooms}
          checkins={checkins}
          invoices={invoices}
          onUpdateInvoices={onUpdateInvoices}
          selectedBooking={null}
          setSelectedBooking={setSelectedBookingForCheckin}
          onUpdateBookings={onUpdateBookings}
          onUpdateRooms={onUpdateRooms}
          onUpdateCheckins={onUpdateCheckins}
          currentRole={currentRole}
          staff={staff}
          onAddAuditLog={onAddAuditLog}
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          loggedInUser={loggedInUser}
          travelAgents={travelAgents}
          onUpdateTravelAgents={onUpdateTravelAgents}
        />
      )}

      {/* 4. CHECK-IN SUB-TAB */}
      {currentSubTab === 'checkin' && (
        <CheckInFormView
          waterBottles={waterBottles}
          onUpdateWaterBottles={onUpdateWaterBottles}
          posOrders={posOrders}
          inventoryProducts={inventoryProducts}
          onUpdateInventoryProducts={onUpdateInventoryProducts}
          inventoryStockMovements={inventoryStockMovements}
          onUpdateInventoryMovements={onUpdateInventoryMovements}
          mode="checkin"
          onSwitchTab={(t) => onSelectSubTab(t)}
          bookings={bookings}
          rooms={rooms}
          checkins={checkins}
          invoices={invoices}
          onUpdateInvoices={onUpdateInvoices}
          selectedBooking={selectedBookingForCheckin}
          setSelectedBooking={setSelectedBookingForCheckin}
          onUpdateBookings={onUpdateBookings}
          onUpdateRooms={onUpdateRooms}
          onUpdateCheckins={onUpdateCheckins}
          currentRole={currentRole}
          staff={staff}
          onAddAuditLog={onAddAuditLog}
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          loggedInUser={loggedInUser}
          travelAgents={travelAgents}
          onUpdateTravelAgents={onUpdateTravelAgents}
          initialEditCheckIn={checkInFormTargetGuest}
          initialViewOnly={checkInFormReadOnly}
          onClearInitialEditCheckIn={() => {
            setCheckInFormTargetGuest(null);
            setCheckInFormReadOnly(false);
          }}
          onBackToInHouse={() => {
            setCheckInFormTargetGuest(null);
            setCheckInFormReadOnly(false);
            onSelectSubTab('inhouse');
          }}
        />
      )}

      {/* 5. IN-HOUSE GUESTS SUB-TAB */}
      <InHouse model={model} />

      {/* 6. CHECK-OUT SUB-TAB */}
      <Departures model={model} />

      {/* 8. BILLING SUB-TAB */}
      {currentSubTab === 'billing' && (
        <InvoiceView
          invoices={invoices}
          bookings={bookings}
          checkins={checkins}
          rooms={rooms}
          posOrders={posOrders}
          currentRole={currentRole}
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          selectedBookingForInvoice={selectedBookingForInvoice}
          setSelectedBookingForInvoice={setSelectedBookingForInvoice}
          onUpdateInvoices={onUpdateInvoices}
          onUpdateCheckins={onUpdateCheckins}
          onUpdateRooms={onUpdateRooms}
          onUpdateBookings={onUpdateBookings}
          onAddAuditLog={onAddAuditLog}
        />
      )}

      {/* 9. GUEST SERVICES SUB-TAB */}
      <GuestServices model={model} />

      {/* 9B. TRAVEL AGENTS / PARTNERS SUB-TAB */}
      {currentSubTab === 'agents' && (
        <TravelAgentManagerView
          travelAgents={travelAgents}
          commissionPayments={agentCommissionPayments}
          bookings={bookings}
          hotelSettings={hotelSettings}
          loggedInUser={loggedInUser}
          onUpdateTravelAgents={(updated) => {
            if (onUpdateTravelAgents) onUpdateTravelAgents(updated);
          }}
          onUpdateCommissionPayments={(updated) => {
            if (onUpdateAgentCommissionPayments) onUpdateAgentCommissionPayments(updated);
          }}
          onAddAuditLog={onAddAuditLog}
        />
      )}

      {/* 10. DOCUMENTS SUB-TAB */}
      <GuestDocuments model={model} />

      {/* 10B. DELETED FOLDER (TRASH / RECYCLE BIN) */}
      {currentSubTab === 'deleted' && (
        <DeletedFolderView
          deletedItems={deletedItems}
          onRestoreItem={onRestoreDeletedItem || (() => {})}
          onPermanentDelete={onPermanentDelete || (() => {})}
          hotelName={hotelSettings.name}
        />
      )}

      {/* 11. REPORTS SUB-TAB */}
      <Reports model={model} />

      {/* 12. SETTINGS SUB-TAB */}
      {currentSubTab === 'settings' && (
        <PolicyManager
          policies={policies}
          currentRole={currentRole}
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          onUpdatePolicies={onUpdatePolicies}
          onAddAuditLog={onAddAuditLog}
        />
      )}

      {/* --- MODALS --- */}

      {/* 1. ADD SERVICE MODAL */}
      <AddService model={model} />

      {/* 2. ADD / ALLOCATE SERVICE TO OCCUPIED ROOM MODAL */}
      <AllocateService model={model} />

      {/* WATER BOTTLE LOG & STOCK MODAL */}
      <WaterBottle model={model} />

      {/* INSPECT GRC / GUEST SLIP MODAL */}
      <GuestRegistrationCard model={model} />

      {/* EDIT IN-HOUSE / WALK-IN GUEST MODAL */}
      <EditInHouseGuest model={model} />

      {/* INSPECT DOCUMENT MODAL */}
      {viewingDocument && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white text-gray-900 rounded-2xl p-6 max-w-3xl w-full max-h-[92vh] flex flex-col space-y-4 shadow-2xl relative border-2 border-luxury-gold-500">
            <button onClick={() => setViewingDocument(null)} className="absolute top-4 right-4 text-gray-500 hover:text-black">
              <X className="w-5 h-5" />
            </button>
            <div className="border-b pb-2 shrink-0">
              <h3 className="text-base font-serif font-bold text-luxury-brown-950">{viewingDocument.title}</h3>
              <p className="text-xs text-gray-500 font-mono">{viewingDocument.guestName} • Room {viewingDocument.roomNumber}</p>
            </div>

            <div className="bg-white p-4 rounded-xl border overflow-y-auto min-h-[180px]" id="front-desk-doc-preview">
              <DocumentPreviewBody doc={viewingDocument} hotelSettings={hotelSettings} />
            </div>

            <div className="flex justify-end pt-2 shrink-0">
              <button onClick={() => printPreviewElement('front-desk-doc-preview', viewingDocument.title)} className="px-4 py-2 bg-luxury-brown-900 text-luxury-gold-300 font-bold text-xs rounded-lg flex items-center gap-1.5">
                <Printer className="w-4 h-4" /> Print Document
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CHECK-OUT CONFIRMATION & ROOM DAMAGE / FINE INSPECTION MODAL */}
      <ConfirmCheckout model={model} />

      {editingCheckedOutGuest && (
        <EditCheckoutModal
          guest={editingCheckedOutGuest}
          rooms={rooms}
          bookings={bookings}
          checkins={checkins}
          invoices={invoices}
          posOrders={posOrders}
          waterBottles={waterBottles}
          hotelSettings={hotelSettings}
          loggedInUser={loggedInUser}
          onUpdateCheckins={onUpdateCheckins}
          onUpdateBookings={onUpdateBookings}
          onUpdateInvoices={onUpdateInvoices}
          onAddAuditLog={onAddAuditLog}
          onClose={() => setEditingCheckedOutGuest(null)}
        />
      )}

      {isConditionsModalOpen && (
        <InvoiceConditionsModal
          hotelSettings={hotelSettings}
          onUpdateHotelSettings={onUpdateHotelSettings}
          onAddAuditLog={onAddAuditLog}
          onClose={() => setIsConditionsModalOpen(false)}
        />
      )}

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
              hotelId: selectedHotelId,
              alsoRemoveGuestProfile,
            });
          }
          setDeleteGuestTarget(null);
        }}
      />
    </div>
  );
}
