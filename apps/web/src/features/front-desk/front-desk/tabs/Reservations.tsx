import React from 'react';
import ReservationView from '../../ReservationView';
import CalendarBookingView from '../../CalendarBookingView';
import { BookOpen, Calendar } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function Reservations({ model }: { model: ScreenModel }) {
  const {
    currentSubTab, roomSubView, setRoomSubView, waterBottles, onUpdateWaterBottles, bookings, rooms,
    checkins, onUpdateCheckins, posOrders, loggedInUser, currentRole, onUpdateBookings, onUpdateRooms,
    handleTriggerCheckIn, handleTriggerCheckOut, hotelSettings, invoices, onUpdateInvoices, onAddAuditLog,
    prefillForReservation, setPrefillForReservation, onMoveToDeletedFolder, travelAgents,
    onUpdateTravelAgents, onCascadeDeleteGuest, onSelectSubTab,
  } = model;

  return (
    <>
      {currentSubTab === 'reservations' && (
        <div className="space-y-4 print:space-y-0">
          {roomSubView === 'calendar' && (
            <div className="flex justify-between items-center bg-white p-3.5 rounded-xl border border-luxury-brown-100 shadow-xs no-print">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-luxury-gold-600" />
                <h3 className="font-serif font-bold text-luxury-brown-900">Stay Overview & Matrix Calendar</h3>
              </div>
              <button
                onClick={() => setRoomSubView('inventory')}
                className="px-3 py-1.5 bg-luxury-beige-100 hover:bg-luxury-beige-200 text-luxury-brown-900 font-bold text-xs rounded-lg flex items-center gap-1.5 transition-colors border border-luxury-brown-200 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-luxury-gold-600" />
                Back to Reservations List
              </button>
            </div>
          )}

          {roomSubView === 'inventory' ? (
            <ReservationView
              waterBottles={waterBottles}
              onUpdateWaterBottles={onUpdateWaterBottles}
              bookings={bookings}
              rooms={rooms}
              checkins={checkins}
              onUpdateCheckins={onUpdateCheckins}
              posOrders={posOrders}
              loggedInUser={loggedInUser}
              currentRole={currentRole}
              onUpdateBookings={onUpdateBookings}
              onUpdateRooms={onUpdateRooms}
              onCheckIn={handleTriggerCheckIn}
              onCheckOut={handleTriggerCheckOut}
              onOpenCalendar={() => setRoomSubView('calendar')}
              hotelSettings={hotelSettings}
              invoices={invoices}
              onUpdateInvoices={onUpdateInvoices}
              onAddAuditLog={onAddAuditLog}
              initialPreselectedBooking={prefillForReservation}
              onClearInitialPreselect={() => setPrefillForReservation(null)}
              onMoveToDeletedFolder={onMoveToDeletedFolder}
              travelAgents={travelAgents}
              onUpdateTravelAgents={onUpdateTravelAgents}
              onCascadeDeleteGuest={onCascadeDeleteGuest}
            />
          ) : (
            <CalendarBookingView
              rooms={rooms}
              bookings={bookings}
              checkins={checkins}
              onUpdateCheckins={onUpdateCheckins}
              loggedInUser={loggedInUser}
              autoMarkDirtyOnCheckout={hotelSettings?.autoMarkDirtyOnCheckout !== false}
              currentRole={currentRole}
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
          )}
        </div>
      )}
    </>
  );
}
