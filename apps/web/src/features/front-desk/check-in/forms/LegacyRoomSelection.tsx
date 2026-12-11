import React from 'react';
import { Hotel } from 'lucide-react';
import type { ScreenModel } from '../types';
import LegacyAdvanceReservation from '../forms/LegacyAdvanceReservation';
import LegacyWalkIn from '../forms/LegacyWalkIn';
import LegacyRoomType from '../forms/LegacyRoomType';
import LegacyStayDates from '../forms/LegacyStayDates';

export default function LegacyRoomSelection({ model }: { model: ScreenModel }) {
  const {
    checkInMode, groupBookingId, totalOccupants, baseOccupancy, selectedRoomMaxOccupancy,
    groupTotalGuests, groupRooms, purposeOfVisit, setPurposeOfVisit, maleCount, setMaleCount, setAdults,
    femaleCount, setFemaleCount, childCount, setChildCount, setChildren, selectedAgentId,
    setSelectedAgentId, travelAgents, setCommissionType, setCommissionValue, commissionType,
    commissionValue, computedAgentCommission,
  } = model;

  return (
    <>
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-luxury-brown-100/60 pb-1.5">
                  <div className="flex items-center gap-2">
                    <Hotel className="w-4 h-4 text-[#9E2A2B]" />
                    <h3 className="text-xs uppercase font-mono tracking-widest text-[color:var(--ds-accent-2,#C5A059)] font-bold">
                      {checkInMode === 'single' ? 'I. Room Allocation & Timelines' : 'I. Group Booking & Multi-Room Allocation'}
                    </h3>
                  </div>
                  {checkInMode === 'group' && (
                    <span className="text-xs font-mono font-bold text-[#9E2A2B] bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                      Group Booking Ref: {groupBookingId}
                    </span>
                  )}
                </div>

                {/* PART 1.A: ADVANCE BOOKING SELECTOR & EXISTING RESERVATION DETAILS SUMMARY */}
        <LegacyAdvanceReservation model={model} />

                {/* PART 2.A & PART 3: WALK-IN BOOKING INFORMATION & EXISTING ADVANCE RESERVATION DETECTION */}
        <LegacyWalkIn model={model} />

        <LegacyRoomType model={model} />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div className="space-y-1">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Occupancy Limit Status</label>
                    <input
                      type="text"
                      disabled
                      value={checkInMode === 'single' ? `${totalOccupants} Occupant(s) (Room Capacity: ${baseOccupancy} Base / ${selectedRoomMaxOccupancy} Max)` : `${groupTotalGuests} Total Guests across ${groupRooms.length} Room(s)`}
                      className="w-full px-3 py-2 border border-luxury-brown-100 bg-gray-50 rounded-lg text-sm text-luxury-brown-600 font-mono"
                    />
                  </div>

                  <div className="space-y-1 col-span-2">
                    <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Purpose of Visit *</label>
                    <input
                      type="text"
                      required
                      value={purposeOfVisit}
                      onChange={(e) => setPurposeOfVisit(e.target.value)}
                      placeholder="Leisure, Sightseeing, Business conference, etc."
                      className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-905 focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Page 2 GRC: No. of Persons (M / F / Ch) & Travel Agent Selector */}
                <div className="p-3.5 bg-[#FAF6F0] border border-[#E6DCCF] rounded-xl space-y-3">
                  <div>
                    <label className="text-[11px] font-mono text-luxury-brown-700 block uppercase font-bold mb-1.5">
                      No. of Persons Breakdown (M / F / Child)
                    </label>
                    <div className="grid grid-cols-3 gap-2 max-w-md">
                      <div>
                        <span className="text-[10px] font-mono text-gray-500 block">Male (M)</span>
                        <input
                          type="number"
                          min={0}
                          value={maleCount}
                          onChange={(e) => {
                            const m = Math.max(0, Number(e.target.value) || 0);
                            setMaleCount(m);
                            setAdults(Math.max(1, m + (Number(femaleCount) || 0)));
                          }}
                          className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-mono text-gray-500 block">Female (F)</span>
                        <input
                          type="number"
                          min={0}
                          value={femaleCount}
                          onChange={(e) => {
                            const f = Math.max(0, Number(e.target.value) || 0);
                            setFemaleCount(f);
                            setAdults(Math.max(1, (Number(maleCount) || 0) + f));
                          }}
                          className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-mono text-gray-500 block">Child (Ch)</span>
                        <input
                          type="number"
                          min={0}
                          value={childCount}
                          onChange={(e) => {
                            const ch = Math.max(0, Number(e.target.value) || 0);
                            setChildCount(ch);
                            setChildren(ch);
                          }}
                          className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Travel Agent / OTA Partner & Commission */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-[#E6DCCF]">
                    <div>
                      <label className="text-[11px] font-mono text-luxury-brown-700 block uppercase font-bold mb-1">
                        Travel Agent / OTA Partner
                      </label>
                      <select
                        value={selectedAgentId}
                        onChange={(e) => {
                          const agId = e.target.value;
                          setSelectedAgentId(agId);
                          const ag = travelAgents.find(a => a.id === agId);
                          if (ag) {
                            setCommissionType(ag.commissionType || 'percentage');
                            setCommissionValue(Number(ag.commissionValue) || 0);
                          } else {
                            setCommissionValue(0);
                          }
                        }}
                        className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white"
                      >
                        <option value="">Direct / No Agent</option>
                        {travelAgents.filter(a => a.status !== 'Inactive').map(ag => (
                          <option key={ag.id} value={ag.id}>
                            {ag.agencyName ? `${ag.agencyName} (${ag.name})` : ag.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedAgentId && (
                      <>
                        <div>
                          <label className="text-[11px] font-mono text-luxury-brown-700 block uppercase font-bold mb-1">
                            Commission Type &amp; Rate
                          </label>
                          <div className="flex gap-1.5">
                            <select
                              value={commissionType}
                              onChange={(e) => setCommissionType(e.target.value as 'percentage' | 'fixed')}
                              className="px-2 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white"
                            >
                              <option value="percentage">% of Tariff</option>
                              <option value="fixed">Fixed ₹</option>
                            </select>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={commissionValue}
                              onChange={(e) => setCommissionValue(Math.max(0, Number(e.target.value) || 0))}
                              className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white"
                            />
                          </div>
                        </div>
                        <div className="flex items-end">
                          <div className="w-full px-3 py-1.5 bg-amber-50 border border-amber-300 rounded-lg text-xs font-mono font-bold text-amber-900 flex justify-between items-center">
                            <span>Agent Comm.:</span>
                            <span>₹{computedAgentCommission.toLocaleString('en-IN')}</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {/* TIMELINES */}
        <LegacyStayDates model={model} />
              </div>
    </>
  );
}
