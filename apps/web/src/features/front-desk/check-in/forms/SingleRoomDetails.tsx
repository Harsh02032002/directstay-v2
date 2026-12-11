import React from 'react';
import { MealPlanType } from '@directstay/shared/types/pms';
import { RefreshCw, Users, BedDouble, AlertCircle } from 'lucide-react';
import { formatDdmmyyyy, getTodayDateStr } from '../utils/checkInDates';
import type { ScreenModel } from '../types';

export default function SingleRoomDetails({ model }: { model: ScreenModel }) {
  const {
    handleAddExtraRoomFromSingle, checkInDate, checkOutDate, selectedRoomNumber, setSelectedRoomNumber,
    rooms, isRoomTrulyAvailable, getRoomOverlappingBooking, isRoomOutOfOrderForCheckIn,
    isRoomDirtyForCheckIn, editingCheckIn, canAuthoriseHkOverride, hkOverrideApproved,
    setHkOverrideApproved, currentRole, hkOverrideReason, setHkOverrideReason, roomRate, setRoomRate,
    standardRate, handleRenewPrice, mealPlan, setMealPlan, adults, userCountTouchedRef,
    extraChargeTouchedRef, setAdults, children, setChildren, applyExtraPersonCharge,
    setApplyExtraPersonCharge, setExtraPersonQty, extraGuestsCount, activeSelectedRoomObj, hasExtraBed,
    setHasExtraBed, extraBedCount, setExtraBedCount, checkInMode, singleTotalOccupants,
    selectedRoomMaxOccupancy, effectiveExtraPaxRate, extraPersonQty, extraPersonRateOverride,
    extraPersonCharge, setExtraPersonRateOverride, extraPersonNightsOverride, stayNights,
    setExtraPersonNightsOverride, singleExtraCalc, extraPersonChargesTotal, extraBedRate, setExtraBedRate,
    extraBedNightsOverride, setExtraBedNightsOverride, extraBedTotal,
  } = model;

  return (
    <>
                      <div className="p-4 rounded-xl bg-[#F4F6F9]/80 border border-[#DCE3EC] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-500">Need more than one room for this booking? Add extra rooms below.</span>
                          <button
                            type="button"
                            onClick={handleAddExtraRoomFromSingle}
                            className="px-3 py-1.5 rounded-lg bg-white hover:bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)] text-xs font-bold text-[color:var(--ds-accent-dark,#8B691E)] cursor-pointer"
                          >
                            + Add Extra Room
                          </button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                          <div className="space-y-1 sm:col-span-2">
                            <label className="text-[11px] font-bold text-[#263449] block">
                              Select Room ({formatDdmmyyyy(checkInDate)} → {formatDdmmyyyy(checkOutDate)}) <span className="text-[color:var(--ds-accent-dark,#A8812B)]">*</span>
                            </label>
                            <select
                              value={selectedRoomNumber}
                              onChange={e => setSelectedRoomNumber(e.target.value)}
                              className="w-full px-3 py-2 border border-[#C2CDD9] rounded-xl text-xs font-bold bg-white text-[#263449] focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                            >
                              <option value="">-- Choose Available Room --</option>
                              {rooms.map(r => {
                                const avail = isRoomTrulyAvailable(r, checkInDate, checkOutDate);
                                const conflictBkg = !avail ? getRoomOverlappingBooking(r.number, checkInDate, checkOutDate) : undefined;
                                const unreadyWarn =
                                  isRoomOutOfOrderForCheckIn(r) ||
                                  (checkInDate <= getTodayDateStr() && isRoomDirtyForCheckIn(r));
                                const statusSuffix = !avail
                                  ? conflictBkg
                                    ? `(Booked: ${conflictBkg.guestName})`
                                    : isRoomDirtyForCheckIn(r)
                                    ? `(Dirty - ${r.cleaningStatus || 'Needs Cleaning'})`
                                    : `(${r.status})`
                                  : unreadyWarn
                                  ? `(⚠ ${isRoomOutOfOrderForCheckIn(r) ? r.status : r.cleaningStatus || 'Dirty'} - Override Req.)`
                                  : '(Available • Clean)';
                                return (
                                  <option key={r.number} value={r.number} disabled={!avail}>
                                    Room {r.number} — {r.category} • ₹{r.rate}/nt {statusSuffix}
                                  </option>
                                );
                              })}
                            </select>
                            {(() => {
                              const selRm = rooms.find(rm => rm.number === selectedRoomNumber);
                              if (
                                !selRm ||
                                editingCheckIn ||
                                !(
                                  isRoomOutOfOrderForCheckIn(selRm) ||
                                  (checkInDate <= getTodayDateStr() && isRoomDirtyForCheckIn(selRm))
                                )
                              ) {
                                return null;
                              }
                              const stLabel = isRoomOutOfOrderForCheckIn(selRm)
                                ? selRm.status
                                : selRm.cleaningStatus || 'Dirty';
                              return (
                                <div className="mt-2 p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-[11px] space-y-1.5">
                                  <div className="font-bold text-amber-950">
                                    ⚠ Room {selRm.number} is marked "{stLabel}" in Housekeeping
                                  </div>
                                  {canAuthoriseHkOverride ? (
                                    <>
                                      <label className="flex items-center gap-2 font-semibold text-amber-900 cursor-pointer">
                                        <input
                                          type="checkbox"
                                          checked={hkOverrideApproved}
                                          onChange={e => setHkOverrideApproved(e.target.checked)}
                                          className="accent-amber-600"
                                        />
                                        <span>Authorise Room Readiness Override ({currentRole})</span>
                                      </label>
                                      {hkOverrideApproved && (
                                        <input
                                          type="text"
                                          value={hkOverrideReason}
                                          onChange={e => setHkOverrideReason(e.target.value)}
                                          placeholder="Enter mandatory override reason..."
                                          className="w-full px-2.5 py-1.5 rounded-lg border border-amber-300 bg-white text-xs text-slate-900"
                                        />
                                      )}
                                    </>
                                  ) : (
                                    <div className="text-rose-700 font-semibold">
                                      Check-in is blocked until Housekeeping marks Room {selRm.number} Clean &amp; Ready (or select another available room).
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">
                              Tariff / Night (₹)
                            </label>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={roomRate || ''}
                                placeholder="Select room"
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e => setRoomRate(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white"
                              />
                              {roomRate !== standardRate && (
                                <button
                                  type="button"
                                  onClick={handleRenewPrice}
                                  title={`Reset to rack rate ₹${standardRate}`}
                                  className="p-2 rounded-lg bg-white border border-[#DCE3EC] hover:bg-amber-50 text-[color:var(--ds-accent-dark,#8B691E)] cursor-pointer"
                                >
                                  <RefreshCw className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Meal Plan</label>
                            <select
                              value={mealPlan}
                              onChange={e => setMealPlan(e.target.value as MealPlanType)}
                              className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-bold bg-white"
                            >
                              <option value="EP">EP (Room Only)</option>
                              <option value="CP">CP (With Breakfast)</option>
                              <option value="MAP">MAP (Breakfast + 1 Meal)</option>
                              <option value="AP">AP (All Meals)</option>
                            </select>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Adults</label>
                            <input
                              type="number"
                              min={1}
                              value={adults}
                              placeholder="Enter adults"
                              onChange={e => {
                                userCountTouchedRef.current = true;
                                extraChargeTouchedRef.current = false;
                                setAdults(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)));
                              }}
                              className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                            />
                          </div>
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Children</label>
                            <input
                              type="number"
                              min={0}
                              value={children}
                              placeholder="Enter children"
                              onChange={e => {
                                userCountTouchedRef.current = true;
                                extraChargeTouchedRef.current = false;
                                setChildren(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)));
                              }}
                              className="w-full px-3 py-1.5 border border-[#DCE3EC] rounded-lg text-xs font-mono font-bold bg-white"
                            />
                          </div>
                          <div className="col-span-2 flex flex-wrap items-center gap-4 pt-4">
                            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#263449] cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={applyExtraPersonCharge}
                                onChange={e => {
                                  const nextOn = e.target.checked;
                                  extraChargeTouchedRef.current = true;
                                  setApplyExtraPersonCharge(nextOn);
                                  if (nextOn) {
                                    setExtraPersonQty(prev => Math.max(1, prev || extraGuestsCount || 1));
                                  }
                                }}
                                className="w-4 h-4 accent-[#B5822D] rounded cursor-pointer"
                              />
                              <Users className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                              <span>Extra Person</span>
                              {extraGuestsCount > 0 && (
                                <span className="ml-1 px-1.5 py-0.5 text-[10px] bg-amber-100 text-amber-800 font-bold rounded-full">
                                  Auto (+{extraGuestsCount} Extra)
                                </span>
                              )}
                            </label>

                            {(() => {
                              const bedBlocked = Boolean(selectedRoomNumber) && activeSelectedRoomObj?.allowExtraBed === false;
                              return (
                                <label
                                  title={bedBlocked ? `Room ${selectedRoomNumber} does not allow an extra bed` : undefined}
                                  className={`inline-flex items-center gap-2 text-xs font-bold select-none ${
                                    bedBlocked ? 'text-slate-400 cursor-not-allowed' : 'text-[#263449] cursor-pointer'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    disabled={bedBlocked}
                                    checked={bedBlocked ? false : hasExtraBed}
                                    onChange={e => {
                                      const nextOn = e.target.checked;
                                      setHasExtraBed(nextOn);
                                      if (nextOn && extraBedCount < 1) {
                                        setExtraBedCount(1);
                                      }
                                    }}
                                    className={`w-4 h-4 accent-[#B5822D] rounded ${
                                      bedBlocked ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                                    }`}
                                  />
                                  <BedDouble className="w-3.5 h-3.5 text-[color:var(--ds-accent,#C49A3A)]" />
                                  <span>Extra Bed / Mattress{bedBlocked ? ' (Not allowed)' : ''}</span>
                                </label>
                              );
                            })()}
                          </div>
                        </div>

                        {checkInMode === 'single' && Boolean(selectedRoomNumber) && singleTotalOccupants > selectedRoomMaxOccupancy && (
                          <div className="mt-2 px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                            <span>
                              <strong>Capacity Alert:</strong> {singleTotalOccupants} Occupants exceeds Room {selectedRoomNumber} standard Max Capacity ({selectedRoomMaxOccupancy} Max). Extra person fee (₹{effectiveExtraPaxRate.toLocaleString('en-IN')}/night) applied automatically.
                            </span>
                          </div>
                        )}

                        {/* CONDITIONAL PANEL 1: EXTRA PERSON (SHOWN ONLY WHEN EXTRA PERSON CHECKBOX IS SELECTED) */}
                        {applyExtraPersonCharge && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-white border border-[color:var(--ds-accent,#C49A3A)]/50 text-xs shadow-2xs">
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
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] font-mono uppercase text-[color:var(--ds-accent-dark,#8B691E)] font-bold">
                                  Price / Night (₹)
                                </label>
                                {extraPersonRateOverride !== '' && Number(extraPersonRateOverride) !== extraPersonCharge && (
                                  <button
                                    type="button"
                                    onClick={() => setExtraPersonRateOverride('')}
                                    className="text-[9.5px] font-mono text-[color:var(--ds-accent-dark,#8B691E)] underline cursor-pointer"
                                    title={`Reset to default ₹${extraPersonCharge}`}
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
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
                              <span className="text-[9.5px] text-slate-400">
                                {singleExtraCalc.extraPersonQty} × ₹{singleExtraCalc.extraPersonRate} × {singleExtraCalc.extraPersonNights}N
                              </span>
                              <strong className="text-sm font-extrabold text-[color:var(--ds-accent-dark,#8B691E)]">
                                Total: ₹{extraPersonChargesTotal.toLocaleString('en-IN')}
                              </strong>
                            </div>
                          </div>
                        )}

                        {/* CONDITIONAL PANEL 2: EXTRA BED / MATTRESS (SHOWN ONLY WHEN EXTRA BED CHECKBOX IS SELECTED) */}
                        {hasExtraBed && activeSelectedRoomObj?.allowExtraBed !== false && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 rounded-xl bg-white border border-amber-300/80 text-xs shadow-2xs">
                            <div>
                              <label className="text-[10px] font-mono uppercase text-amber-800 font-bold block">
                                Beds / Mattresses (Qty)
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={extraBedCount}
                                onChange={e => setExtraBedCount(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                                className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg font-mono font-bold bg-white"
                              />
                            </div>
                            <div>
                              <div className="flex items-center justify-between">
                                <label className="text-[10px] font-mono uppercase text-amber-800 font-bold">
                                  Price / Night (₹)
                                </label>
                                {extraBedRate !== (extraPersonCharge || 500) && (
                                  <button
                                    type="button"
                                    onClick={() => setExtraBedRate(extraPersonCharge > 0 ? extraPersonCharge : 500)}
                                    className="text-[9.5px] font-mono text-amber-800 underline cursor-pointer"
                                  >
                                    Reset
                                  </button>
                                )}
                              </div>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={extraBedRate}
                                onChange={e => setExtraBedRate(Math.max(0, Number(e.target.value) || 0))}
                                className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg font-mono font-bold bg-white"
                              />
                            </div>
                            <div>
                              <label className="text-[10px] font-mono uppercase text-amber-800 font-bold block">
                                Applicable Nights
                              </label>
                              <input
                                type="number"
                                min={1}
                                value={extraBedNightsOverride !== '' ? extraBedNightsOverride : stayNights}
                                onChange={e =>
                                  setExtraBedNightsOverride(
                                    e.target.value === '' ? '' : Math.max(1, Math.floor(Number(e.target.value) || 1))
                                  )
                                }
                                className="w-full mt-1 px-2.5 py-1.5 border border-[#DCE3EC] rounded-lg font-mono font-bold bg-white"
                              />
                            </div>
                            <div className="flex flex-col justify-end text-right font-mono pb-1">
                              <span className="text-[9.5px] text-slate-400">
                                {singleExtraCalc.extraBedQty} × ₹{singleExtraCalc.extraBedRate} × {singleExtraCalc.extraBedNights}N
                              </span>
                              <strong className="text-sm font-extrabold text-amber-800">
                                Total: ₹{extraBedTotal.toLocaleString('en-IN')}
                              </strong>
                            </div>
                          </div>
                        )}
                      </div>
    </>
  );
}
