import React from 'react';
import { GuestDeleteConfirmModal } from '../../guests/GuestDeleteConfirmModal';
import type { FrontDeskModuleProps } from './types';
import { useFrontDeskModule } from './hooks/useFrontDeskModule';
import { createBookingPricing } from './utils/createBookingPricing';
import { createBookingSubmit } from './utils/createBookingSubmit';
import { selectFrontDeskRecords } from './utils/selectFrontDeskRecords';
import FrontDeskNavigation from './components/FrontDeskNavigation';
import InHouseRooms from './tabs/InHouseRooms';
import PreArrival from './tabs/PreArrival';
import BookingList from './tabs/BookingList';
import FrontDeskBookingForm from './forms/FrontDeskBookingForm';
import Calendar from './tabs/Calendar';
import RoomServices from './tabs/RoomServices';
import GuestDocuments from './tabs/GuestDocuments';
import LifecycleReports from './tabs/LifecycleReports';
import ShiftRoom from './modals/ShiftRoom';
import CancelBooking from './modals/CancelBooking';

export const FrontDeskModule: React.FC<FrontDeskModuleProps> = (props) => {
  const state = useFrontDeskModule(props);
  const pricing = createBookingPricing(state);
  const bookingSubmit = createBookingSubmit(pricing);
  const model = selectFrontDeskRecords(bookingSubmit);
  const {
    deleteGuestTarget, setDeleteGuestTarget, onDeleteGuestRecord,
  } = model;

  return (
    <div className="space-y-5">
      {/* Module Header & Connected Lifecycle Sub-Navigation Pills */}
      <FrontDeskNavigation model={model} />

      {/* 12:00 PM DAILY STAY CONTINUATION BANNER (Calm Light Cream Theme) */}
      <InHouseRooms model={model} />

      {/* STEP 2: PRE-ARRIVAL DESK */}
      <PreArrival model={model} />

      {/* SUB-TAB 1, 3, 4, 5/6: ALL BOOKINGS / ADVANCE BOOKINGS / CHECK-IN / IN-HOUSE / CHECK-OUT DIRECTORY */}
      <BookingList model={model} />

      {/* STEP 1 & WALK-IN: FULL CREATE / EDIT BOOKING PAGE (Exact Day Name, Open Stay 12 PM, 5% GST, No Overlap) */}
      <FrontDeskBookingForm model={model} />

      {/* SUB-TAB: 7-DAY ROOM TAPE CALENDAR */}
      <Calendar model={model} />

      {/* SUB-TAB: ADDITIONAL SERVICES & WATER BOTTLE LOGS */}
      <RoomServices model={model} />

      {/* SUB-TAB: GUEST ID DOCUMENTS & FRRO C-FORM ARCHIVE */}
      <GuestDocuments model={model} />

      {/* STEP 8: ALL 9 REQUIRED LIFECYCLE REPORTS */}
      <LifecycleReports model={model} />

      {/* MODAL: IN-HOUSE ROOM CHANGE / SHIFT WITH AVAILABILITY VALIDATION */}
      <ShiftRoom model={model} />

      {/* MODAL: CANCEL RESERVATION / MARK NO-SHOW & REFUND WORKFLOW */}
      <CancelBooking model={model} />

      <GuestDeleteConfirmModal
        target={deleteGuestTarget}
        onCancel={() => setDeleteGuestTarget(null)}
        onConfirm={(alsoRemoveGuestProfile) => {
          if (deleteGuestTarget && onDeleteGuestRecord) {
            onDeleteGuestRecord({
              bookingId: deleteGuestTarget.bookingId,
              checkinId: deleteGuestTarget.checkinId,
              bookingRef: deleteGuestTarget.bookingRef,
              guestName: deleteGuestTarget.guestName,
              mobile: deleteGuestTarget.mobile,
              roomNumbers: deleteGuestTarget.roomNumbers,
              alsoRemoveGuestProfile,
            });
          }
          setDeleteGuestTarget(null);
        }}
      />
    </div>
  );
};
