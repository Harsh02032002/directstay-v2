import React from 'react';
import { Users, Trash2, X } from 'lucide-react';
import { formatDdmmyyyy } from '../utils/checkInDates';
import type { ScreenModel } from '../types';

export default function GroupRoomDetails({ model }: { model: ScreenModel }) {
  const {
    groupRooms, bookingCategory, groupName, setGroupName, setCheckInMode, setSelectedRoomNumber,
    handleAddGroupRoom, setShowQuickGroupPicker, showQuickGroupPicker, checkInDate, checkOutDate, rooms,
    isRoomTrulyAvailable, quickGroupSelectedRooms, setQuickGroupSelectedRooms,
    handleAddMultipleGroupRooms, stayNights, handleUpdateGroupRoom, isExtraBedAllowedForRoom,
    userCountTouchedRef, handleRemoveGroupRoom, effectiveRoomChargesTotal,
    effectiveExtraPersonChargesTotal, effectiveExtraBedTotal, applyExtraPersonCharge,
    extraChargeTouchedRef, setApplyExtraPersonCharge, setExtraPersonQty, groupExtraGuestsCount,
    extraPersonQty, extraPersonRateOverride, extraPersonCharge, setExtraPersonRateOverride,
    extraPersonNightsOverride, setExtraPersonNightsOverride, groupExtraPersonChargesTotal,
  } = model;

  return (
    <>
                      <div className="p-4 rounded-xl bg-[#F4F6F9]/80 border border-[#DCE3EC] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-bold text-[#263449]">
                              {groupRooms.length === 0
                                ? 'No rooms added yet. Click + Add Room or + Add Group Rooms.'
                                : `Group Rooming List (${groupRooms.length} Room${groupRooms.length > 1 ? 's' : ''})`}
                            </span>
                            {bookingCategory === 'group' && (
                              <input
                                type="text"
                                value={groupName}
                                onChange={e => setGroupName(e.target.value)}
                                placeholder="Group / Family Name..."
                                className="px-2.5 py-1 border border-[#DCE3EC] rounded-lg text-xs bg-white font-semibold"
                              />
                            )}
                          </div>
                          <div className="flex items-center gap-2">
                            {bookingCategory === 'individual' && (
                              <button
                                type="button"
                                onClick={() => {
                                  const first = groupRooms[0]?.roomNumber || '';
                                  setCheckInMode('single');
                                  if (first) setSelectedRoomNumber(first);
                                }}
                                className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#F4F6F9] border border-[#DCE3EC] text-xs font-bold text-[#263449] cursor-pointer"
                              >
                                ← Single Room
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={handleAddGroupRoom}
                              className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FDF8ED] border border-[#C2CDD9] text-xs font-bold text-[#263449] cursor-pointer"
                            >
                              + Add Room
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowQuickGroupPicker(prev => !prev)}
                              className="px-3 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] text-white border border-[color:var(--ds-accent-dark,#A8812B)] text-xs font-bold cursor-pointer"
                            >
                              + Add Group Rooms
                            </button>
                          </div>
                        </div>

                        {/* Quick Multi-Room Picker Drawer */}
                        {showQuickGroupPicker && (
                          <div className="p-3 rounded-xl bg-white border-2 border-[color:var(--ds-accent,#C49A3A)] space-y-2.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-[#263449]">
                                Select multiple available rooms for {formatDdmmyyyy(checkInDate)} → {formatDdmmyyyy(checkOutDate)}
                              </span>
                              <button
                                type="button"
                                onClick={() => setShowQuickGroupPicker(false)}
                                className="text-slate-400 hover:text-slate-700 cursor-pointer"
                              >
                                <X className="w-4 h-4" />
                              </button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {rooms
                                .filter(r => isRoomTrulyAvailable(r, checkInDate, checkOutDate) && !groupRooms.some(gr => gr.roomNumber === r.number))
                                .map(r => {
                                  const checked = quickGroupSelectedRooms.includes(r.number);
                                  return (
                                    <label
                                      key={r.number}
                                      className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                                        checked
                                          ? 'bg-[#FDF8ED] border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-accent-dark,#8B691E)]'
                                          : 'bg-[#F4F6F9] border-[#DCE3EC] text-slate-700 hover:bg-slate-100'
                                      }`}
                                    >
                                      <input
                                        type="checkbox"
                                        checked={checked}
                                        onChange={e => {
                                          if (e.target.checked) {
                                            setQuickGroupSelectedRooms(prev => [...prev, r.number]);
                                          } else {
                                            setQuickGroupSelectedRooms(prev => prev.filter(n => n !== r.number));
                                          }
                                        }}
                                        className="accent-[#B5822D]"
                                      />
                                      Rm {r.number} ({r.category} • ₹{r.rate})
                                    </label>
                                  );
                                })}
                            </div>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => handleAddMultipleGroupRooms(quickGroupSelectedRooms)}
                                className="px-3.5 py-1.5 rounded-lg bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[color:var(--ds-accent-dark,#A8812B)] border border-[color:var(--ds-accent,#C49A3A)] text-[#263449] text-xs font-bold cursor-pointer"
                              >
                                Add Selected Rooms ({quickGroupSelectedRooms.length})
                              </button>
                            </div>
                          </div>
                        )}

                        {/* Group Rooms Table */}
                        {groupRooms.length > 0 && (
                          <div className="overflow-x-auto rounded-xl border border-[#DCE3EC] bg-white">
                            <table className="w-full text-xs text-left">
                              <thead className="bg-[#F4F6F9] text-[#263449] font-mono text-[10px] uppercase border-b border-[#DCE3EC]">
                                <tr>
                                  <th className="p-2.5">Room #</th>
                                  <th className="p-2.5">Category</th>
                                  <th className="p-2.5">Rate / Night</th>
                                  <th className="p-2.5 text-center">Extra Bed</th>
                                  <th className="p-2.5">Pax (A / C)</th>
                                  <th className="p-2.5">Guest Name</th>
                                  <th className="p-2.5 text-right">Room Total</th>
                                  <th className="p-2.5 text-center">Action</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-luxury-brown-100">
                                {groupRooms.map(gr => {
                                  const rmSubtotal =
                                    (Number(gr.rate) || 0) * stayNights +
                                    (gr.hasExtraBed ? (Number(gr.extraBedCount) || 1) * (Number(gr.extraBedRate) || 500) * stayNights : 0);
                                  return (
                                    <tr key={gr.id}>
                                      <td className="p-2">
                                        <select
                                          value={gr.roomNumber}
                                          onChange={e => handleUpdateGroupRoom(gr.id, 'roomNumber', e.target.value)}
                                          className="px-2 py-1 border border-[#DCE3EC] rounded-lg font-mono font-bold text-xs bg-white"
                                        >
                                          {rooms.map(r => {
                                            const takenByOtherRow = groupRooms.some(o => o.id !== gr.id && o.roomNumber === r.number);
                                            const avail =
                                              r.number === gr.roomNumber ||
                                              (!takenByOtherRow && isRoomTrulyAvailable(r, checkInDate, checkOutDate));
                                            return (
                                              <option key={r.number} value={r.number} disabled={!avail}>
                                                Rm {r.number} ({r.category})
                                              </option>
                                            );
                                          })}
                                        </select>
                                      </td>
                                      <td className="p-2 font-semibold text-slate-700">{gr.category}</td>
                                      <td className="p-2">
                                        <input
                                          type="number"
                                          step="any"
                                          min={0}
                                          value={gr.rate}
                                          onChange={e => handleUpdateGroupRoom(gr.id, 'rate', Number(e.target.value) || 0)}
                                          className="w-20 px-2 py-1 border border-[#DCE3EC] rounded-lg font-mono font-bold text-xs"
                                        />
                                      </td>
                                      <td className="p-2 text-center">
                                        <div className="flex flex-col items-center gap-1">
                                          <input
                                            type="checkbox"
                                            disabled={!isExtraBedAllowedForRoom(gr.roomNumber)}
                                            title={!isExtraBedAllowedForRoom(gr.roomNumber) ? `Room ${gr.roomNumber} does not allow an extra bed` : 'Add extra bed / mattress'}
                                            checked={isExtraBedAllowedForRoom(gr.roomNumber) ? gr.hasExtraBed : false}
                                            onChange={e => handleUpdateGroupRoom(gr.id, 'hasExtraBed', e.target.checked)}
                                            className={`w-4 h-4 accent-[#B5822D] ${isExtraBedAllowedForRoom(gr.roomNumber) ? 'cursor-pointer' : 'cursor-not-allowed opacity-40'}`}
                                          />
                                          {gr.hasExtraBed && isExtraBedAllowedForRoom(gr.roomNumber) && (
                                            <div className="flex items-center gap-1 pt-0.5">
                                              <input
                                                type="number"
                                                min={1}
                                                value={gr.extraBedCount}
                                                onChange={e => handleUpdateGroupRoom(gr.id, 'extraBedCount', Math.max(1, Number(e.target.value) || 1))}
                                                className="w-10 px-1 py-0.5 border border-amber-300 rounded font-mono text-[10px] text-center bg-amber-50/50"
                                                title="Extra Bed Qty"
                                              />
                                              <span className="text-[10px] text-slate-400">×</span>
                                              <input
                                                type="number"
                                                step="any"
                                                min={0}
                                                value={gr.extraBedRate}
                                                onChange={e => handleUpdateGroupRoom(gr.id, 'extraBedRate', Math.max(0, Number(e.target.value) || 0))}
                                                className="w-14 px-1 py-0.5 border border-amber-300 rounded font-mono text-[10px] font-bold bg-white"
                                                title="Extra Bed Rate / Night (₹)"
                                              />
                                            </div>
                                          )}
                                        </div>
                                      </td>
                                      <td className="p-2">
                                        <div className="flex items-center gap-1">
                                          <input
                                            type="number"
                                            min={1}
                                            value={gr.adults}
                                            onChange={e => {
                                              userCountTouchedRef.current = true;
                                              handleUpdateGroupRoom(gr.id, 'adults', Math.max(1, Number(e.target.value) || 1));
                                            }}
                                            className="w-11 px-1.5 py-1 border border-[#DCE3EC] rounded font-mono text-center"
                                            title="Adults"
                                          />
                                          <span className="text-slate-400">/</span>
                                          <input
                                            type="number"
                                            min={0}
                                            value={gr.children}
                                            onChange={e => {
                                              userCountTouchedRef.current = true;
                                              handleUpdateGroupRoom(gr.id, 'children', Math.max(0, Number(e.target.value) || 0));
                                            }}
                                            className="w-11 px-1.5 py-1 border border-[#DCE3EC] rounded font-mono text-center"
                                            title="Children"
                                          />
                                        </div>
                                      </td>
                                      <td className="p-2">
                                        <input
                                          type="text"
                                          value={gr.assignedGuestName}
                                          onChange={e => handleUpdateGroupRoom(gr.id, 'assignedGuestName', e.target.value)}
                                          placeholder="Guest name"
                                          className="w-full min-w-[110px] px-2 py-1 border border-[#DCE3EC] rounded-lg text-xs"
                                        />
                                      </td>
                                      <td className="p-2 text-right font-mono font-bold text-[#263449]">
                                        ₹{rmSubtotal.toLocaleString('en-IN')}
                                      </td>
                                      <td className="p-2 text-center">
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveGroupRoom(gr.id)}
                                          className="text-slate-600 hover:bg-amber-50 p-1 rounded cursor-pointer"
                                          title="Remove Room"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            <div className="px-3 py-2 bg-[#FDF8ED] border-t border-[#DCE3EC] flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                              <span className="text-[#263449] font-bold">
                                Combined Group Charges ({groupRooms.length} Room{groupRooms.length > 1 ? 's' : ''} × {stayNights} Night{stayNights > 1 ? 's' : ''})
                              </span>
                              <span className="text-[color:var(--ds-accent-dark,#8B691E)] font-extrabold">
                                Rooms: ₹{effectiveRoomChargesTotal.toLocaleString('en-IN')}
                                {effectiveExtraPersonChargesTotal > 0 ? ` + Extra Person: ₹${effectiveExtraPersonChargesTotal.toLocaleString('en-IN')}` : ''}
                                {effectiveExtraBedTotal > 0 ? ` + Extra Beds: ₹${effectiveExtraBedTotal.toLocaleString('en-IN')}` : ''}
                              </span>
                            </div>
                          </div>
                        )}

                        {/* Group Mode Separate Extra Person Checkbox (OFF by default, fields hidden until checked) */}
                        {groupRooms.length > 0 && (
                          <div className="pt-1 space-y-2">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={applyExtraPersonCharge}
                                onChange={e => {
                                  const nextOn = e.target.checked;
                                  extraChargeTouchedRef.current = true;
                                  setApplyExtraPersonCharge(nextOn);
                                  if (nextOn) {
                                    setExtraPersonQty(prev => Math.max(1, prev || groupExtraGuestsCount || 1));
                                  }
                                }}
                                className="w-4 h-4 accent-[#B5822D] rounded cursor-pointer"
                              />
                              <Users className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                              <span>Extra Person</span>
                              {groupExtraGuestsCount > 0 && (
                                <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-800 font-bold rounded-full">
                                  Auto (+{groupExtraGuestsCount} Extra)
                                </span>
                              )}
                            </label>

                            {applyExtraPersonCharge && (
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-white border border-[color:var(--ds-accent,#C49A3A)]/50 text-xs">
                                <div>
                                  <label className="text-[10px] font-mono uppercase text-[color:var(--ds-accent-dark,#8B691E)] font-bold block">
                                    Extra Persons (Qty)
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    value={extraPersonQty}
                                    onChange={e => {
                                      extraChargeTouchedRef.current = true;
                                      setExtraPersonQty(Math.max(1, Math.floor(Number(e.target.value) || 1)));
                                    }}
                                    className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg font-mono font-bold bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-mono uppercase text-[color:var(--ds-accent-dark,#8B691E)] font-bold block">
                                    Price / Night (₹)
                                  </label>
                                  <input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={extraPersonRateOverride !== '' ? extraPersonRateOverride : extraPersonCharge}
                                    onChange={e =>
                                      setExtraPersonRateOverride(
                                        e.target.value === '' ? 0 : Math.max(0, Number(e.target.value) || 0)
                                      )
                                    }
                                    className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg font-mono font-bold bg-white"
                                  />
                                </div>
                                <div>
                                  <label className="text-[10px] font-mono uppercase text-[color:var(--ds-accent-dark,#8B691E)] font-bold block">
                                    Applicable Nights
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    value={extraPersonNightsOverride !== '' ? extraPersonNightsOverride : stayNights}
                                    onChange={e =>
                                      setExtraPersonNightsOverride(
                                        e.target.value === '' ? '' : Math.max(1, Math.floor(Number(e.target.value) || 1))
                                      )
                                    }
                                    className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg font-mono font-bold bg-white"
                                  />
                                </div>
                                <div className="flex flex-col justify-end text-right font-mono pb-1">
                                  <strong className="text-sm font-extrabold text-[color:var(--ds-accent-dark,#8B691E)]">
                                    Total: ₹{groupExtraPersonChargesTotal.toLocaleString('en-IN')}
                                  </strong>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
    </>
  );
}
