import React from 'react';
import { FileCheck, UserCheck, Eye, ArrowLeft, Edit3 } from 'lucide-react';
import { showToast } from '@directstay/shared/lib/toast';
import type { ScreenModel } from '../types';

export default function CheckInFormHeader({ model }: { model: ScreenModel }) {
  const {
    editingCheckIn, isViewOnly, selectedBooking, isFutureAdvanceArrival, setShowAdvanceLookup,
    showAdvanceLookup, eligibleReservations, onBackToInHouse, handleCancelEditCheckIn, setActiveSubTab,
    setIsViewOnly, isSubmittingAction, handleCreateReservationAction, hallOnly,
  } = model;

  return (
    <>
              <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F6F9] border border-[#DCE3EC] rounded-2xl px-4 py-3 shadow-2xs no-print">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-base sm:text-lg font-serif font-bold text-[#263449]">
                    {editingCheckIn
                      ? isViewOnly
                        ? `View Stay Details — #${editingCheckIn.id}`
                        : `Edit Stay — #${editingCheckIn.id}`
                      : selectedBooking
                      ? `Check-In Reservation — #${selectedBooking.id}`
                      : hallOnly
                      ? 'New Hall Booking'
                      : isFutureAdvanceArrival
                      ? 'New Advance Reservation'
                      : 'New Check-In & Reservation'}
                  </h2>
                  {editingCheckIn && isViewOnly && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-[10px] font-mono font-extrabold uppercase tracking-wide">
                      <Eye className="w-3 h-3" /> Read-Only View
                    </span>
                  )}
                  {editingCheckIn && !isViewOnly && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-accent-dark,#8B691E)] text-[10px] font-mono font-extrabold uppercase tracking-wide">
                      <Edit3 className="w-3 h-3" /> Editing Stay
                    </span>
                  )}
                  {!(editingCheckIn && isViewOnly) && (
                    <button
                      type="button"
                      onClick={() => setShowAdvanceLookup(prev => !prev)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                        showAdvanceLookup || selectedBooking
                          ? 'bg-[#FDF8ED] border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-accent-dark,#8B691E)]'
                          : 'bg-white border-[#DCE3EC] text-[#263449] hover:bg-[#F4F6F9]'
                      }`}
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      {selectedBooking
                        ? `Loaded: ${selectedBooking.id}`
                        : `Load Existing Booking (${eligibleReservations.length})`}
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {editingCheckIn && onBackToInHouse ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleCancelEditCheckIn();
                        onBackToInHouse();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F4F6F9] border border-[#DCE3EC] text-xs font-bold text-[#263449] cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Back to In-House Guests
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSubTab('folios')}
                      className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F4F6F9] border border-[#DCE3EC] text-xs font-bold text-[#263449] cursor-pointer"
                    >
                      ← Folios &amp; History
                    </button>
                  )}

                  {editingCheckIn && isViewOnly ? (
                    <button
                      type="button"
                      onClick={() => {
                        setIsViewOnly(false);
                        showToast(`Switched to Edit Mode for ${editingCheckIn.guestName} (Room ${editingCheckIn.roomNumber}).`, 'info');
                      }}
                      className="px-4 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Edit This Stay
                    </button>
                  ) : (
                    <>
                      {!editingCheckIn && !hallOnly && (
                        <button
                          type="button"
                          disabled={isSubmittingAction}
                          onClick={() => handleCreateReservationAction('Draft', 'Draft Saved')}
                          className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FDF8ED] border border-[#C2CDD9] text-xs font-bold text-[#263449] cursor-pointer disabled:opacity-50"
                        >
                          Save Draft
                        </button>
                      )}
                      {editingCheckIn && (
                        <button
                          type="button"
                          onClick={() => setIsViewOnly(true)}
                          className="px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#BFDBFE] text-xs font-bold text-[#1E40AF] cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" /> View Mode
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={isSubmittingAction}
                        className="px-4 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <FileCheck className="w-3.5 h-3.5" />
                        {isSubmittingAction
                          ? 'Saving Check-In...'
                          : editingCheckIn
                          ? 'Update Stay'
                          : hallOnly
                          ? 'Confirm Hall Booking'
                          : isFutureAdvanceArrival
                          ? 'Confirm Advance Booking'
                          : selectedBooking
                          ? 'Complete Check-In Now'
                          : 'Reserve & Check-In Now'}
                      </button>
                    </>
                  )}
                </div>
              </div>
    </>
  );
}
