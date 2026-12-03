import React from 'react';
import { Plus, Trash2, CheckCircle2, BedDouble, Edit3, AlertTriangle } from 'lucide-react';
import { BookingRecord, MealPlanType, RoomAsset } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import type { ScreenModel } from '../types';

export default function RoomRequirements({ model }: { model: ScreenModel }) {
  const {
    checkInDate, checkOutDate, handleAddCategoryRow, requirements, rooms, getPlanRate,
    findOverlappingBookingForRoom, setRequirements, assetGroups, handleToggleRoomChip, isOpenStay,
    bookings, onSelectBooking, openBookingForEdit,
  } = model;

  return (
    <>
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">
                    Booked Requirements & Overlap-Protected Room Assignment Chips
                  </h3>
                  <p className="text-xs text-slate-500">
                    Rooms with overlapping dates ({checkInDate} to {checkOutDate}) are automatically locked to prevent double-booking
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddCategoryRow}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-400 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  + Add Category Row
                </button>
              </div>

              <div className="space-y-4">
                {requirements.map((req, idx) => {
                  const categoryRooms = rooms.filter((r) => r.category === req.categoryName);

                  return (
                    <div
                      key={req.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-3"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Asset Category #{idx + 1}
                          </label>
                          <select
                            value={req.categoryName}
                            onChange={(e) => {
                              const newCat = e.target.value;
                              const newPrice = getPlanRate(newCat, req.planName);
                              const usedOthers = new Set(
                                requirements
                                  .filter((r) => r.id !== req.id)
                                  .flatMap((r) => r.assignedRooms)
                              );
                              const firstAvail = rooms.find(
                                (rm) =>
                                  rm.category === newCat &&
                                  rm.status === 'Available' &&
                                  !usedOthers.has(rm.number) &&
                                  !findOverlappingBookingForRoom(rm.number)
                              );
                              setRequirements((prev) =>
                                prev.map((r) =>
                                  r.id === req.id
                                    ? {
                                        ...r,
                                        categoryName: newCat,
                                        unitPrice: newPrice,
                                        assignedRooms: firstAvail ? [firstAvail.number] : [],
                                        qty: 1,
                                      }
                                    : r
                                )
                              );
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                          >
                            {assetGroups.map((g) => (
                              <option key={g.id} value={g.name}>
                                {g.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="sm:col-span-4">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Rate Plan Type
                          </label>
                          <select
                            value={req.planName}
                            onChange={(e) => {
                              const newPlan = e.target.value as MealPlanType;
                              const newPrice = getPlanRate(req.categoryName, newPlan);
                              setRequirements((prev) =>
                                prev.map((r) =>
                                  r.id === req.id
                                    ? { ...r, planName: newPlan, unitPrice: newPrice }
                                    : r
                                )
                              );
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                          >
                            <option value="Only Rooms">Only Rooms</option>
                            <option value="Meals Included">Meals Included</option>
                            <option value="EP(SG)">EP(SG)</option>
                            <option value="CP (With Breakfast)">CP (With Breakfast)</option>
                          </select>
                        </div>

                        <div className="sm:col-span-2">
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            Room Qty
                          </label>
                          <input
                            type="number"
                            min={1}
                            max={10}
                            value={req.qty}
                            onChange={(e) => {
                              const nextQty = Math.max(1, Number(e.target.value));
                              const usedOthers = new Set(
                                requirements
                                  .filter((r) => r.id !== req.id)
                                  .flatMap((r) => r.assignedRooms)
                              );
                              const availForCat = rooms
                                .filter(
                                  (rm) =>
                                    rm.category === req.categoryName &&
                                    rm.status === 'Available' &&
                                    !usedOthers.has(rm.number) &&
                                    !findOverlappingBookingForRoom(rm.number)
                                )
                                .slice(0, nextQty)
                                .map((rm) => rm.number);
                              setRequirements((prev) =>
                                prev.map((r) =>
                                  r.id === req.id
                                    ? {
                                        ...r,
                                        qty: availForCat.length > 0 ? availForCat.length : nextQty,
                                        assignedRooms:
                                          availForCat.length > 0 ? availForCat : r.assignedRooms.slice(0, nextQty),
                                      }
                                    : r
                                )
                              );
                            }}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                          />
                        </div>

                        <div className="sm:col-span-2 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-[10px] font-bold uppercase text-slate-400">
                              Tariff/N
                            </div>
                            <div className="text-xs font-extrabold text-slate-900">
                              {formatCurrency(req.unitPrice)}
                            </div>
                          </div>
                          {requirements.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setRequirements((prev) => prev.filter((r) => r.id !== req.id))
                              }
                              className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Room Assignment Chips with Overlap Prevention */}
                      <div>
                        <div className="text-[11px] font-bold text-slate-600 mb-2 flex flex-wrap items-center justify-between gap-1">
                          <span>
                            Click Available Room Chips to Assign ({req.assignedRooms.length} selected):
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Date-overlapping or Dirty/Blocked rooms are locked automatically
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {categoryRooms.map((room) => {
                            const isSelected = req.assignedRooms.includes(room.number);
                            const overlappingBkg = findOverlappingBookingForRoom(room.number);
                            const isSelectedConflict = isSelected && Boolean(overlappingBkg);
                            const isOtherBooking = !isSelected && Boolean(overlappingBkg);
                            const isBlocked = room.status === 'Out of Service';
                            const isDirty = room.status === 'Dirty';
                            const conflictRangeLabel = overlappingBkg
                              ? overlappingBkg.isOpenStay
                                ? `${overlappingBkg.checkInDate} → Continuing / Open Stay`
                                : `${overlappingBkg.checkInDate} → ${overlappingBkg.checkOutDate}`
                              : '';

                            return (
                              <button
                                type="button"
                                key={room.id}
                                disabled={isOtherBooking || isBlocked}
                                title={
                                  overlappingBkg
                                    ? `Conflict: Room ${room.number} has Booking ${overlappingBkg.bookingNo} (${overlappingBkg.customerName}) for ${conflictRangeLabel}`
                                    : `${room.name} (${room.category})`
                                }
                                onClick={() => handleToggleRoomChip(req.id, room.number)}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 ${
                                  isSelectedConflict
                                    ? 'bg-rose-600 text-white border-rose-700 shadow-sm cursor-pointer'
                                    : isSelected
                                    ? 'bg-slate-900 text-amber-400 border-slate-900 shadow-sm cursor-pointer'
                                    : isOtherBooking
                                    ? 'bg-rose-50 text-rose-700 border-rose-200 cursor-not-allowed'
                                    : isBlocked
                                    ? 'bg-rose-50 text-rose-400 border-rose-200 cursor-not-allowed'
                                    : isDirty
                                    ? 'bg-amber-50 text-amber-800 border-amber-300 hover:border-amber-500 cursor-pointer'
                                    : 'bg-white text-slate-700 border-slate-200 hover:border-amber-500 cursor-pointer'
                                }`}
                              >
                                <BedDouble className="w-3.5 h-3.5" />
                                <span>{room.name}</span>
                                {(isOtherBooking || isSelectedConflict) && overlappingBkg && (
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[9px] ${
                                      isSelectedConflict
                                        ? 'bg-rose-900/60 text-white'
                                        : 'bg-rose-200 text-rose-900'
                                    }`}
                                  >
                                    {overlappingBkg.isOpenStay
                                      ? `Continuing (${overlappingBkg.customerName.split(' ')[0]})`
                                      : `Overlap (${overlappingBkg.customerName.split(' ')[0]})`}
                                  </span>
                                )}
                                {isDirty && !isSelected && (
                                  <span className="px-1.5 py-0.2 rounded bg-amber-200 text-amber-900 text-[9px]">
                                    Dirty
                                  </span>
                                )}
                                {isSelected && !isSelectedConflict && <CheckCircle2 className="w-3.5 h-3.5 text-amber-400" />}
                              </button>
                            );
                          })}
                        </div>
                        {(() => {
                          const conflictsInCat = categoryRooms
                            .map((rm) => ({ room: rm, conflict: findOverlappingBookingForRoom(rm.number) }))
                            .filter((x): x is { room: RoomAsset; conflict: BookingRecord } => Boolean(x.conflict));
                          if (conflictsInCat.length === 0) return null;
                          const uniqueConflicts = Array.from(
                            new Map(conflictsInCat.map((item) => [item.conflict.id, item])).values()
                          );
                          return (
                            <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50/90 border border-amber-300/80 space-y-1.5 text-[11px]">
                              <div className="font-bold text-amber-950 flex items-center gap-1.5">
                                <AlertTriangle className="w-3.5 h-3.5 text-amber-700 shrink-0" />
                                <span>
                                  {conflictsInCat.length} room{conflictsInCat.length === 1 ? '' : 's'} locked for selected dates ({checkInDate} → {isOpenStay ? 'Continuing Stay' : checkOutDate})
                                </span>
                              </div>
                              <div className="space-y-1">
                                {uniqueConflicts.slice(0, 4).map(({ room, conflict }) => {
                                  const canDirectEdit =
                                    bookings.some((bk) => bk.id === conflict.id) &&
                                    !conflict.isCheckedOut &&
                                    conflict.status !== 'Cancelled' &&
                                    conflict.status !== 'No-Show';
                                  return (
                                    <div
                                      key={conflict.id}
                                      className="flex flex-wrap items-center justify-between gap-2 bg-white/90 px-2.5 py-1.5 rounded-lg border border-amber-200"
                                    >
                                      <span className="text-slate-700">
                                        <strong>Rm {conflict.roomNumbers?.join(', ') || room.number}</strong> •{' '}
                                        <span className="font-mono font-bold text-slate-900">{conflict.bookingNo}</span>{' '}
                                        ({conflict.customerName}) —{' '}
                                        <span className="font-semibold text-rose-700">
                                          {conflict.checkInDate} → {conflict.isOpenStay ? 'Continuing / Open Stay' : conflict.checkOutDate}
                                        </span>
                                      </span>
                                      {canDirectEdit && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            conflict.isCheckedIn
                                              ? onSelectBooking(conflict)
                                              : openBookingForEdit(conflict)
                                          }
                                          className="px-2 py-0.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                                        >
                                          <Edit3 className="w-2.5 h-2.5" />
                                          <span>{conflict.isCheckedIn ? 'View / Manage Stay' : 'Edit Reservation'}</span>
                                        </button>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
    </>
  );
}
