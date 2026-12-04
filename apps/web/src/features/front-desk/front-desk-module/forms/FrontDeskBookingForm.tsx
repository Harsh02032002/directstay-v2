import React from 'react';
import type { ScreenModel } from '../types';
import GuestDetails from '../forms/GuestDetails';
import RoomRequirements from '../forms/RoomRequirements';
import BookingPaymentSummary from '../forms/BookingPaymentSummary';

export default function FrontDeskBookingForm({ model }: { model: ScreenModel }) {
  const {
    normalizedSubTab, handleSaveBookingSubmit,
  } = model;

  return (
    <>
      {(normalizedSubTab === 'reservations' || normalizedSubTab === 'walkin') && (
        <form id="frontdesk-booking-form" onSubmit={handleSaveBookingSubmit} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left 2 Columns: Customer Details + Occupants + Requirements & Room Assignment Chips */}
          <div className="lg:col-span-2 space-y-5">
        <GuestDetails model={model} />

            {/* Booked Requirements & Non-Overlapping Room Assignment Chips */}
        <RoomRequirements model={model} />
          </div>

          {/* Right Column: Billing Summary, 5% GST, Discount, Source & Advance Settlement */}
        <BookingPaymentSummary model={model} />
        </form>
      )}
    </>
  );
}
