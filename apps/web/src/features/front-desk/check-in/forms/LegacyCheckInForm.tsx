import React from 'react';
import { FileCheck } from 'lucide-react';
import type { ScreenModel } from '../types';
import LegacyRoomSelection from '../forms/LegacyRoomSelection';
import LegacyGuestDetails from '../forms/LegacyGuestDetails';
import LegacyAdditionalGuests from '../forms/LegacyAdditionalGuests';
import LegacyBilling from '../forms/LegacyBilling';

export default function LegacyCheckInForm({ model }: { model: ScreenModel }) {
  const {
    handleSaveCheckIn, editingCheckIn, selectedBooking, effectiveMode,
  } = model;

  return (
    <>
            <form onSubmit={handleSaveCheckIn} className="space-y-6">
              
              {/* PANEL I: ROOM DETAILS / GROUP ALLOCATION */}
        <LegacyRoomSelection model={model} />

            {/* PANEL II: PRIMARY GUEST DETAILS */}
        <LegacyGuestDetails model={model} />

            {/* PANEL III: ADDITIONAL COMPANION GUESTS */}
        <LegacyAdditionalGuests model={model} />

            {/* PANEL IV: BILLING & TARIFF MODEL */}
        <LegacyBilling model={model} />

            {/* SUBMIT BUTTON */}
            <div className="pt-4 no-print">
              <button
                type="submit"
                className="w-full py-3.5 bg-[#F6DE98] hover:bg-[#E8CE84] border-2 border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] font-bold text-sm tracking-wide rounded-xl flex items-center justify-center gap-2 shadow-xs hover:shadow-md transition-all cursor-pointer active:scale-99"
              >
                <FileCheck className="w-5 h-5 text-[color:var(--ds-accent-dark,#8B691E)]" />
                {editingCheckIn
                  ? `UPDATE WALK-IN / STAY DETAILS (${editingCheckIn.id}) & SAVE`
                  : selectedBooking
                  ? `COMPLETE RESERVATION CHECK-IN (${selectedBooking.id}) & GENERATE SLIP`
                  : effectiveMode === 'walkin'
                  ? 'COMPLETE WALK-IN REGISTRATION & CHECK-IN GUEST'
                  : 'SAVE HOTEL COMPLIANCE REGISTRATION & COMPLETE CHECK-IN'}
              </button>
            </div>
            
          </form>
    </>
  );
}
