import React from 'react';
import { BookingSource } from '@directstay/shared/types/pms';
import { UserCheck, FileText, Search } from 'lucide-react';
import type { ScreenModel } from '../types';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function LegacyWalkIn({ model }: { model: ScreenModel }) {
  const {
    effectiveMode, editingCheckIn, walkInReservationLookup, setWalkInReservationLookup, checkInMode,
    groupBookingId, walkInPreviewBookingId, walkInBookingDate, walkInBookingDateManualRef,
    setWalkInBookingDate, walkInBookingSource, setWalkInBookingSource, matchingExistingReservation,
    switchWorkflowTab, handleSelectAdvanceBooking,
  } = model;

  return (
    <>
                {effectiveMode === 'walkin' && !editingCheckIn && (
                  <div className="space-y-3">
                    <div className="bg-[#FAF6F0] border border-[#E6DCCF] rounded-xl p-3.5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DCCF] pb-1.5">
                        <span className="text-xs font-mono text-[color:var(--ds-accent-dark,#8B691E)] uppercase font-bold flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-[#9E2A2B]" /> Walk-In Booking Information
                        </span>
                        <div className="relative w-full sm:w-72">
                          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            value={walkInReservationLookup}
                            onChange={(e) => setWalkInReservationLookup(e.target.value)}
                            placeholder="Check Advance Booking (Mobile / Ref ID)..."
                            className="w-full pl-8 pr-2.5 py-1 border border-luxury-brown-200 rounded-lg text-[11px] font-mono bg-white text-luxury-brown-950 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                            Booking ID (Auto-Generated)
                          </label>
                          <input
                            type="text"
                            readOnly
                            value={checkInMode === 'group' ? groupBookingId : walkInPreviewBookingId}
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 bg-white/80 rounded-lg text-xs font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)]"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                            Booking Date *
                          </label>
                          <input
                            type="date"
                            value={walkInBookingDate}
                            onChange={(e) => {
                              walkInBookingDateManualRef.current = true;
                              setWalkInBookingDate(e.target.value);
                            }}
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-950 font-semibold"
                          />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                            Booking Source
                          </label>
                          <CustomizableSelect
                            value={walkInBookingSource}
                            onChange={(e) => setWalkInBookingSource(e.target.value as BookingSource)}
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white text-luxury-brown-950"
                          >
                            <option value="Walk-in">Walk-in</option>
                            <option value="Direct">Direct</option>
                            <option value="Phone">Phone</option>
                            <option value="Website">Website</option>
                            <option value="Travel Agent">Travel Agent</option>
                            <option value="Corporate">Corporate</option>
                            <option value="Other">Other</option>
                          </CustomizableSelect>
                        </div>
                      </div>
                    </div>

                    {/* PART 3: EXISTING ADVANCE RESERVATION DETECTION BANNER */}
                    {matchingExistingReservation && (
                      <div className="bg-[#FDF8ED] border-2 border-[color:var(--ds-accent,#C49A3A)] rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs animate-fade-in">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2 py-0.5 bg-[color:var(--ds-accent-dark,#8B691E)] text-white font-mono text-[10px] font-bold uppercase tracking-wider rounded">
                              EXISTING ADVANCE RESERVATION FOUND
                            </span>
                            <span className="text-xs font-mono font-bold text-[color:var(--ds-primary,#17120F)]">
                              {matchingExistingReservation.id}
                            </span>
                            <span className="text-[11px] font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                              Advance Paid: ₹{Number(matchingExistingReservation.advanceAmount || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <p className="text-xs text-[#263449]">
                            <strong>{matchingExistingReservation.guestName}</strong> ({matchingExistingReservation.mobile}) •{' '}
                            {matchingExistingReservation.roomNumber
                              ? `Room ${matchingExistingReservation.roomNumber}`
                              : matchingExistingReservation.roomType}{' '}
                            • Stay: <strong>{matchingExistingReservation.checkInDate}</strong> to{' '}
                            <strong>{matchingExistingReservation.checkOutDate || 'Open'}</strong>
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Click <strong>Load &amp; Autofill</strong> to switch to Advance Booking Check-In without creating a duplicate reservation or overwriting advance payments.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const matched = matchingExistingReservation;
                            setWalkInReservationLookup('');
                            switchWorkflowTab('checkin');
                            handleSelectAdvanceBooking(matched);
                          }}
                          className="px-4 py-2 bg-[color:var(--ds-accent-dark,#8B691E)] hover:bg-[#735617] text-white font-bold text-xs rounded-lg flex items-center gap-1.5 shrink-0 shadow-sm cursor-pointer transition-colors"
                        >
                          <UserCheck className="w-4 h-4" /> Load &amp; Autofill
                        </button>
                      </div>
                    )}
                  </div>
                )}
    </>
  );
}
