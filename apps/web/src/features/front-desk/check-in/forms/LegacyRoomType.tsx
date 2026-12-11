import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function LegacyRoomType({ model }: { model: ScreenModel }) {
  const {
    checkInMode, rooms, isRoomTrulyAvailable, selectedBooking, editingCheckIn, selectedRoomNumber,
    setSelectedRoomNumber, roomType, adults, extraChargeTouchedRef, setAdults, children, setChildren,
    standardRate, roomRate, handleRenewPrice, setRoomRate, manualDiscount, setManualDiscount, stayNights,
    hasExtraBed, setHasExtraBed, extraBedTotal, extraBedCount, setExtraBedCount, extraBedRate,
    setExtraBedRate, groupName, setGroupName, groupBookingId, setGroupBookingId, groupRooms,
    handleAddGroupRoom, handleUpdateGroupRoom, setGroupRooms, handleRemoveGroupRoom, groupTotalGuests,
    groupRoomChargesPerNight, groupExtraBedPerNight, groupRoomChargesTotal, groupExtraBedChargesTotal,
  } = model;

  return (
    <>
                {checkInMode === 'single' ? (
                  /* SINGLE ROOM ALLOCATION */
                  <div className="space-y-4">
                    {(() => {
                      const availableSelectableRooms = rooms.filter(
                        r =>
                          isRoomTrulyAvailable(r) ||
                          (selectedBooking && selectedBooking.roomNumber === r.number) ||
                          (editingCheckIn && editingCheckIn.roomNumber === r.number)
                      );

                      return (
                        <>
                          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:col-span-4">
                            <div className="space-y-1">
                              <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">
                                Allocated Room *
                              </label>
                              <select
                                required
                                value={selectedRoomNumber}
                                onChange={(e) => setSelectedRoomNumber(e.target.value)}
                                className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                              >
                                <option value="">
                                  {rooms.length === 0
                                    ? '-- No Rooms Configured Yet (Add Rooms in Room Management) --'
                                    : availableSelectableRooms.length === 0
                                    ? '-- No Rooms Available for Selected Dates --'
                                    : '-- Choose Room --'}
                                </option>
                                {availableSelectableRooms.map(r => {
                                  const isCurrentEditedRoom = Boolean(editingCheckIn && editingCheckIn.roomNumber === r.number);
                                  const isSelectedAdvRoom = Boolean(selectedBooking && selectedBooking.roomNumber === r.number);
                                  const statusLabel = isCurrentEditedRoom
                                    ? '(Current Room - Editing)'
                                    : isSelectedAdvRoom
                                    ? `(Advance Booked — ${selectedBooking?.guestName})`
                                    : `(Available - Std: ₹${r.rate})`;
                                  return (
                                    <option key={r.number} value={r.number}>
                                      Rm {r.number} - {r.category} {statusLabel}
                                    </option>
                                  );
                                })}
                              </select>
                            </div>

                            <div className="space-y-1">
                              <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Room Category</label>
                              <input
                                type="text"
                                disabled
                                value={roomType || 'Standard'}
                                className="w-full px-3 py-2 border border-luxury-brown-100 bg-gray-50 rounded-lg text-sm text-luxury-brown-700 font-semibold"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Adults Count *</label>
                              <input
                                type="number"
                                required
                                min={1}
                                value={adults}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  extraChargeTouchedRef.current = false;
                                  setAdults(val === '' ? '' : Math.max(1, parseInt(val, 10) || 1));
                                }}
                                onBlur={() => {
                                  if (adults === '' || Number(adults) < 1) setAdults(1);
                                }}
                                className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                              />
                            </div>

                            <div className="space-y-1">
                              <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Children Count *</label>
                              <input
                                type="number"
                                required
                                min={0}
                                value={children}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  extraChargeTouchedRef.current = false;
                                  setChildren(val === '' ? '' : Math.max(0, parseInt(val, 10) || 0));
                                }}
                                onBlur={() => {
                                  if (children === '' || Number(children) < 0) setChildren(0);
                                }}
                                className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-bold focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                              />
                            </div>
                          </div>

                          {/* Point 1 Quick Room Tariff Edit + Separate Discount Bar right at Room Selection */}
                          <div className="p-3.5 rounded-xl bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/50 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono uppercase font-bold text-slate-500 block">
                                Fixed Room Rack Rate
                              </span>
                              <div className="px-3 py-2 rounded-lg bg-white/80 border border-slate-200 font-mono font-bold text-sm text-slate-600">
                                ₹{standardRate.toLocaleString('en-IN')} / Night
                              </div>
                            </div>
                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-1">
                                <label className="text-[10px] font-mono uppercase font-bold text-[#9E2A2B]">
                                  Check-In Room Tariff (₹/Night) *
                                </label>
                                {roomRate !== standardRate && (
                                  <button
                                    type="button"
                                    onClick={handleRenewPrice}
                                    className="text-[9.5px] font-mono font-bold text-amber-800 bg-amber-100 hover:bg-amber-200 px-1.5 py-0.5 rounded cursor-pointer"
                                  >
                                    ↺ Reset
                                  </button>
                                )}
                              </div>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={roomRate}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={(e) => setRoomRate(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full px-3 py-2 border-2 border-[#9E2A2B] rounded-lg text-sm bg-white font-mono font-bold text-[#9E2A2B] focus:outline-none"
                                placeholder="Editable room tariff"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[10px] font-mono uppercase font-bold text-emerald-800 block">
                                Additional Discount (₹)
                              </label>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={manualDiscount}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={(e) => setManualDiscount(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full px-3 py-2 border-2 border-emerald-300 rounded-lg text-sm bg-white font-mono font-bold text-emerald-800 focus:outline-none"
                                placeholder="Separate flat discount"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-mono uppercase font-bold text-slate-600 block">
                                Effective Room Total ({stayNights}N)
                              </span>
                              <div className="px-3 py-2 rounded-lg bg-white border border-slate-300 font-mono font-bold text-sm text-slate-900 flex items-center justify-between">
                                <span>₹{Math.max(0, roomRate * stayNights - manualDiscount).toLocaleString('en-IN')}</span>
                                {roomRate !== standardRate && (
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${roomRate < standardRate ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                                    {roomRate < standardRate ? `-₹${standardRate - roomRate}/N` : `+₹${roomRate - standardRate}/N`}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </>
                      );
                    })()}

                    {/* EXTRA BED SECTION FOR SINGLE ROOM */}
                    {(() => {
                      const selRoomObj = rooms.find(r => r.number === selectedRoomNumber);
                      const isExtraAllowed = selRoomObj ? selRoomObj.allowExtraBed !== false : true;
                      if (!isExtraAllowed) {
                        return (
                          <div className="bg-rose-50/80 border border-rose-200 p-3 rounded-xl flex items-center justify-between gap-2 text-xs text-rose-900 font-mono">
                            <span className="flex items-center gap-1.5 font-bold">
                              <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                              Extra Bed / Mattress: NOT ALLOWED
                            </span>
                            <span className="text-[11px] text-rose-700 italic">
                              Room {selectedRoomNumber || ''} is configured as a compact room (Room Setup: No Extra Bed).
                            </span>
                          </div>
                        );
                      }
                      return (
                        <div className="bg-amber-50/60 border border-amber-200 p-3.5 rounded-xl space-y-3">
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                id="extra-bed-toggle"
                                checked={hasExtraBed}
                                onChange={(e) => setHasExtraBed(e.target.checked)}
                                className="w-4 h-4 text-[#9E2A2B] rounded focus:ring-[color:var(--ds-accent-2,#C5A059)]"
                              />
                              <label htmlFor="extra-bed-toggle" className="text-xs font-bold text-amber-950 uppercase font-mono cursor-pointer">
                                Provide Extra Mattress / Bed for Guest?
                              </label>
                            </div>
                            {hasExtraBed && (
                              <span className="text-xs font-mono font-bold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                                Auto-added to Guest Bill: + ₹{extraBedTotal} ({stayNights} Nights)
                              </span>
                            )}
                          </div>

                          {hasExtraBed && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-amber-200/80 animate-fade-in">
                              <div className="space-y-1">
                                <label className="text-[10px] font-mono text-amber-900 block uppercase font-bold">Extra Bed Quantity</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={4}
                                  value={extraBedCount}
                                  onChange={(e) => setExtraBedCount(Number(e.target.value))}
                                  className="w-full px-3 py-1.5 border border-amber-300 rounded-lg text-xs bg-white text-amber-950 font-bold"
                                />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[10px] font-mono text-amber-900 block uppercase font-bold">Price per Bed / Night (₹)</label>
                                <input
                                  type="number"
                                  step="any"
                                  min={0}
                                  value={extraBedRate}
                                  onChange={(e) => setExtraBedRate(Number(e.target.value))}
                                  className="w-full px-3 py-1.5 border border-amber-300 rounded-lg text-xs bg-white text-amber-950 font-mono font-bold"
                                />
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
                ) : (
                  /* GROUP CHECK-IN ALLOCATION TABLE */
                  <div className="space-y-4 bg-amber-50/20 border border-amber-200 p-4 rounded-xl">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-xs font-mono text-luxury-brown-700 block uppercase font-bold">Group / Organization Name *</label>
                        <input
                          type="text"
                          required={checkInMode === 'group'}
                          value={groupName}
                          onChange={(e) => setGroupName(e.target.value)}
                          placeholder="e.g. Tata Motors Sales Team / Roy Family Wedding Group"
                          className="w-full px-3 py-2 border border-luxury-brown-300 rounded-lg text-sm bg-white font-semibold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-mono text-luxury-brown-700 block uppercase font-bold">Group Booking ID Reference</label>
                        <input
                          type="text"
                          value={groupBookingId}
                          onChange={(e) => setGroupBookingId(e.target.value)}
                          className="w-full px-3 py-2 border border-luxury-brown-200 bg-gray-50 rounded-lg text-sm font-mono font-bold text-luxury-brown-900"
                        />
                      </div>
                    </div>

                    <div className="space-y-2 pt-2">
                      <div className="flex justify-between items-center border-b pb-1">
                        <span className="text-xs font-mono font-bold uppercase text-luxury-brown-900">Allocated Rooms in Group ({groupRooms.length})</span>
                        <button
                          type="button"
                          onClick={handleAddGroupRoom}
                          className="px-3 py-1 bg-luxury-brown-900 hover:bg-luxury-brown-800 text-luxury-gold-300 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" /> Add Room to Group
                        </button>
                      </div>

                      <div className="overflow-x-auto border border-luxury-brown-200 rounded-lg bg-white">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-luxury-beige-100/50 border-b font-mono uppercase text-[10px] text-luxury-brown-800">
                            <tr>
                              <th className="p-2">Room #</th>
                              <th className="p-2">Category</th>
                              <th className="p-2">Rate/Night</th>
                              <th className="p-2">Extra Bed?</th>
                              <th className="p-2">Occupants</th>
                              <th className="p-2">Assigned Guest / Phone</th>
                              <th className="p-2 text-center">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {groupRooms.map((gr, idx) => (
                              <tr key={gr.id} className="hover:bg-amber-50/30">
                                <td className="p-2">
                                  <select
                                    value={gr.roomNumber}
                                    onChange={(e) => handleUpdateGroupRoom(gr.id, 'roomNumber', e.target.value)}
                                    className="px-2 py-1 border border-gray-300 rounded font-bold text-xs"
                                  >
                                    {rooms
                                      .filter(r => isRoomTrulyAvailable(r) || gr.roomNumber === r.number)
                                      .map(r => (
                                        <option key={r.number} value={r.number}>
                                          Rm {r.number} ({r.category})
                                        </option>
                                      ))}
                                  </select>
                                </td>
                                <td className="p-2 text-gray-600 font-semibold">{gr.category}</td>
                                <td className="p-2 font-mono font-bold">
                                  <div className="flex items-center gap-1">
                                    <span>₹</span>
                                    <input
                                      type="number"
                                      step="any"
                                      min={0}
                                      value={gr.rate}
                                      onChange={(e) => handleUpdateGroupRoom(gr.id, 'rate', Math.max(0, Number(e.target.value) || 0))}
                                      className="w-20 px-1.5 py-0.5 border border-[#9E2A2B] rounded text-xs font-bold text-[#9E2A2B] bg-white"
                                      title={`Fixed Rack Rate: ₹${gr.originalRate}`}
                                    />
                                  </div>
                                  {gr.originalRate > 0 && gr.rate !== gr.originalRate && (
                                    <span className={`block text-[9.5px] mt-0.5 ${gr.rate < gr.originalRate ? 'text-rose-600' : 'text-blue-600'}`}>
                                      Fixed: ₹{gr.originalRate} ({gr.rate < gr.originalRate ? `-₹${gr.originalRate - gr.rate}` : `+₹${gr.rate - gr.originalRate}`})
                                    </span>
                                  )}
                                </td>
                                <td className="p-2 font-mono">
                                  {(() => {
                                    const grRoomObj = rooms.find(r => r.number === gr.roomNumber);
                                    const canExtra = grRoomObj ? grRoomObj.allowExtraBed !== false : true;
                                    if (!canExtra) {
                                      return (
                                        <span className="text-[10px] text-rose-700 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200" title="Extra bed not possible for this room">
                                          ✕ No Bed
                                        </span>
                                      );
                                    }
                                    return (
                                      <div className="flex items-center gap-1.5">
                                        <input
                                          type="checkbox"
                                          checked={Boolean(gr.hasExtraBed)}
                                          onChange={(e) => {
                                            const isChecked = e.target.checked;
                                            setGroupRooms(prev =>
                                              prev.map(item => {
                                                if (item.id !== gr.id) return item;
                                                const fallbackRate =
                                                  Number(grRoomObj?.extraPersonCharge) > 0
                                                    ? Number(grRoomObj?.extraPersonCharge)
                                                    : 500;
                                                return {
                                                  ...item,
                                                  hasExtraBed: isChecked,
                                                  extraBedCount: Number(item.extraBedCount) > 0 ? item.extraBedCount : 1,
                                                  extraBedRate:
                                                    Number(item.extraBedRate) > 0 ? item.extraBedRate : fallbackRate,
                                                };
                                              })
                                            );
                                          }}
                                          className="w-4 h-4 rounded text-[#9E2A2B] cursor-pointer"
                                        />
                                        {gr.hasExtraBed && (
                                          <div className="flex items-center gap-0.5 text-[10px] text-amber-900 font-bold">
                                            <span>+₹</span>
                                            <input
                                              type="number"
                                              step="any"
                                              min={0}
                                              value={gr.extraBedRate}
                                              onChange={(e) =>
                                                handleUpdateGroupRoom(
                                                  gr.id,
                                                  'extraBedRate',
                                                  Math.max(0, Number(e.target.value) || 0)
                                                )
                                              }
                                              className="w-14 px-1 py-0.5 border border-amber-300 rounded bg-amber-50/60 text-[10px] font-mono font-bold text-amber-950"
                                              title="Extra Bed Rate per Night"
                                            />
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })()}
                                </td>
                                <td className="p-2">
                                  <div className="flex items-center gap-1 text-[11px]">
                                    <span>A:</span>
                                    <input
                                      type="number"
                                      min={1}
                                      value={gr.adults}
                                      onChange={(e) => handleUpdateGroupRoom(gr.id, 'adults', Number(e.target.value))}
                                      className="w-10 px-1 border rounded"
                                    />
                                    <span>C:</span>
                                    <input
                                      type="number"
                                      min={0}
                                      value={gr.children}
                                      onChange={(e) => handleUpdateGroupRoom(gr.id, 'children', Number(e.target.value))}
                                      className="w-10 px-1 border rounded"
                                    />
                                  </div>
                                </td>
                                <td className="p-2 space-y-1">
                                  <input
                                    type="text"
                                    placeholder="Guest Name in this room"
                                    value={gr.assignedGuestName}
                                    onChange={(e) => handleUpdateGroupRoom(gr.id, 'assignedGuestName', e.target.value)}
                                    className="w-full px-2 py-0.5 border rounded text-[11px]"
                                  />
                                </td>
                                <td className="p-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveGroupRoom(gr.id)}
                                    className="p-1 text-rose-600 hover:bg-rose-50 rounded"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="p-2.5 bg-amber-100/60 border border-amber-300 rounded-lg flex flex-wrap justify-between items-center text-xs font-mono font-bold text-amber-950">
                        <span>Group Summary: {groupRooms.length} Room(s) | {groupTotalGuests} Guest(s)</span>
                        <span>Nightly Tariff: ₹{groupRoomChargesPerNight} | Extra Beds: +₹{groupExtraBedPerNight}</span>
                        <span>Stay Total ({stayNights} Nights): ₹{groupRoomChargesTotal + groupExtraBedChargesTotal}</span>
                      </div>
                    </div>
                  </div>
                )}
    </>
  );
}
