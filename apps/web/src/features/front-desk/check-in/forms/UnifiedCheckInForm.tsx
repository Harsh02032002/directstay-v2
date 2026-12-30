import React from 'react';
import { Eye, Edit3 } from 'lucide-react';
import type { ScreenModel } from '../types';
import CheckInFormHeader from '../forms/CheckInFormHeader';
import CheckInBookingNotice from '../forms/CheckInBookingNotice';
import CheckInSidebar from '../forms/CheckInSidebar';
import BookingAndRoomDetails from '../forms/BookingAndRoomDetails';
import CheckInWaterBottles from '../forms/CheckInWaterBottles';
import CheckInStayDates from '../forms/CheckInStayDates';
import CheckInGuestDetails from '../forms/CheckInGuestDetails';
import CheckInAdditionalGuests from '../forms/CheckInAdditionalGuests';
import CheckInTravelAgent from '../forms/CheckInTravelAgent';
import CheckInBilling from '../forms/CheckInBilling';
import HallOnlyBookingForm, { HallBookingSaved } from '../forms/HallOnlyBookingForm';

export default function UnifiedCheckInForm({ model }: { model: ScreenModel }) {
  const {
    handleSaveCheckIn, editingCheckIn, isViewOnly, finalAmount, balanceAmount, setIsViewOnly,
    isSubmittingAction, isFutureAdvanceArrival, hallOnly, saveHallOnlyBooking,
  } = model;

  return (
    <>
            <form
              onSubmit={e => {
                if (!hallOnly) return handleSaveCheckIn(e);
                e.preventDefault();
                saveHallOnlyBooking();
              }}
              className="space-y-4">
              {/* TOP ACTION BAR */}
        <CheckInFormHeader model={model} />

              {editingCheckIn && isViewOnly && (
                <div className="bg-[#EFF6FF] border border-[#BFDBFE] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#1E3A8A] no-print">
                  <div className="flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <span>
                      <strong>Read-Only Stay View:</strong> Displaying all check-in details, room tariff, add-ons, GST, and payments for{' '}
                      <strong>{editingCheckIn.guestName}</strong> (Room <strong>{editingCheckIn.roomNumber}</strong>). Click <strong>Edit This Stay</strong> to modify.
                    </span>
                  </div>
                </div>
              )}

              {/* INLINE BACKEND-CONFIRMED SUCCESS BANNER */}
        <CheckInBookingNotice model={model} />
        <HallBookingSaved model={model} />

              {/* MAIN 2-COLUMN WORKSPACE: LEFT STICKY SIDEBAR + RIGHT SINGLE-PAGE SECTIONS */}
              <fieldset
                disabled={isViewOnly}
                className={`border-0 p-0 m-0 min-w-0 ${
                  isViewOnly
                    ? '[&_input]:bg-[#F8FAFC] [&_select]:bg-[#F8FAFC] [&_textarea]:bg-[#F8FAFC] [&_input]:text-[#1E293B] [&_select]:text-[#1E293B] [&_input]:opacity-100 [&_select]:opacity-100'
                    : ''
                }`}
              >
              <div className="grid grid-cols-1 lg:grid-cols-[272px_minmax(0,1fr)] gap-5 items-start">
                {/* ================= LEFT SIDEBAR ================= */}
        <CheckInSidebar model={model} />

                {/* ================= MAIN RIGHT SINGLE-PAGE FORM ================= */}
                {hallOnly ? (
                  <HallOnlyBookingForm model={model} />
                ) : (
                <div className="space-y-4">
                  {/* SECTION 1: STAY & RATE */}
        <BookingAndRoomDetails model={model} />

                  {/* WATER BOTTLES (COMPLIMENTARY + CHARGEABLE + LIVE INVENTORY SYNC + INLINE QUICK STOCK ADD) */}
        <CheckInWaterBottles model={model} />

                  {/* AUXILIARY & CUSTOM CHARGES */}
        <CheckInStayDates model={model} />

                  {/* SECTION 2: GUEST DETAILS */}
        <CheckInGuestDetails model={model} />

                  {/* SECTION 3: COLLAPSIBLE PACKAGES & ADD-ONS */}
        <CheckInAdditionalGuests model={model} />

                  {/* SECTION 4: COLLAPSIBLE SPECIAL REQUESTS & PREFERENCES */}
        <CheckInTravelAgent model={model} />

                  {/* SECTION 5: PRICING REVIEW, PAYMENT & CONFIRMATION */}
        <CheckInBilling model={model} />
                </div>
                )}
              </div>
              </fieldset>
              {/* MOBILE STICKY TOTAL & ACTION BAR (a hall-only booking has its own total and button) */}
              {!hallOnly && (
              <div className="lg:hidden sticky bottom-0 z-20 -mx-1 px-3 py-2.5 bg-white/95 backdrop-blur border-t-2 border-[color:var(--ds-accent,#C49A3A)] rounded-t-2xl shadow-lg flex items-center justify-between gap-3 no-print">
                <div className="font-mono leading-tight">
                  <span className="text-[10px] uppercase text-slate-500 block">Total / Due</span>
                  <strong className="text-sm text-[#263449]">₹{finalAmount.toLocaleString('en-IN')}</strong>
                  <span className={`text-[11px] ml-2 font-bold ${balanceAmount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                    {balanceAmount > 0 ? `Due ₹${balanceAmount.toLocaleString('en-IN')}` : 'PAID'}
                  </span>
                </div>
                {editingCheckIn && isViewOnly ? (
                  <button
                    type="button"
                    onClick={() => setIsViewOnly(false)}
                    className="px-4 py-2 rounded-xl bg-[color:var(--ds-accent,#C49A3A)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs font-extrabold cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" /> Edit This Stay
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={isSubmittingAction}
                    className="px-4 py-2 rounded-xl bg-[#F6E9C8] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/50 border border-[color:var(--ds-accent,#C49A3A)] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    {isSubmittingAction ? 'Saving...' : editingCheckIn ? 'Update Stay' : isFutureAdvanceArrival ? 'Confirm Advance Booking' : 'Reserve & Check-In'}
                  </button>
                )}
              </div>
              )}
            </form>
    </>
  );
}
