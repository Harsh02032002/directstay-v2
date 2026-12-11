import React from 'react';
import { showToast } from '@directstay/shared/lib/toast';
import TimePicker12h from '../../../../shared/ui/TimePicker12h';
import { getTodayDateStr } from '../utils/reservationDates';
import type { ScreenModel } from '../types';
import ReservationRooms from '../forms/ReservationRooms';
import ReservationCharges from '../forms/ReservationCharges';
import ReservationPayments from '../forms/ReservationPayments';

export default function ReservationStayDetails({ model }: { model: ScreenModel }) {
  const {
    checkInTime, editingBooking, allowBackDatedCheckIn, checkInDate, handleCheckInDateChange,
    setCheckInTime, checkOutDate, handleCheckOutDateChange, handleCheckOutDateBlur, stayHours,
    setStayHours, selectedRoomList, numberOfRooms, handleNumberOfRoomsChange, calNights,
    handleNightsInputChange, maleCount, setMaleCount, femaleCount, setAdults, isMultiRoomMode,
    setBookingPrice, computeAutoPriceForStay, roomPrice, childCount, activeMatchedRoom, hasExtraBed,
    extraBedCount, extraBedRate, setFemaleCount, setChildCount, setChildren, adults,
    handleRenewReservationPrice, singleRate, setSingleRate, occupancyType, setRoomPrice, children,
    doubleRate, setDoubleRate, setExtraBedRate, bookingPrice, multiRoomSelections, notes, setNotes,
  } = model;

  return (
    <>
              <div className="p-3.5 rounded-xl bg-white border border-luxury-brown-200/70 space-y-3.5">
                <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449] block border-b border-slate-100 pb-1.5">
                  (C) Stay &amp; Room Details :-
                </span>

                {/* 1. Arrival Date & Departure Date */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div className="space-y-1">
                    <div className="min-h-[22px] flex items-center justify-between">
                      <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                        Arrival Date *
                      </label>
                      <span className="text-[10px] font-mono text-[color:var(--ds-accent-dark,#8B691E)] font-bold">
                        {checkInTime}
                      </span>
                    </div>
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-1.5 items-center">
                      <input
                        type="date"
                        required
                        min={editingBooking || allowBackDatedCheckIn ? undefined : getTodayDateStr()}
                        value={checkInDate}
                        onWheel={(e) => e.currentTarget.blur()}
                        onChange={(e) => handleCheckInDateChange(e.target.value)}
                        className="w-full min-w-0 h-9 px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900"
                      />
                      <TimePicker12h
                        value={checkInTime}
                        onChange={(display12h, hhmm24) => {
                          const today = getTodayDateStr();
                          const now = new Date();
                          const nowHhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
                          if (!editingBooking && !allowBackDatedCheckIn && checkInDate === today && hhmm24 < nowHhmm) {
                            showToast('Past arrival time blocked. Enable back-dated check-in in Property Setup.', 'warning');
                            return;
                          }
                          setCheckInTime(display12h);
                        }}
                        className="h-9 !rounded-lg"
                        title="Arrival Time (12-Hour AM / PM)"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="min-h-[22px] flex items-center justify-between gap-1.5">
                      <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">Departure Date</label>
                      {checkInDate && checkOutDate && checkInDate === checkOutDate ? (
                        <span className="text-[9.5px] leading-none text-indigo-700 font-bold font-mono bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-200">
                          ⚡ Hourly / Day-Use Stay
                        </span>
                      ) : checkOutDate ? (
                        <div className="flex items-center gap-1.5 leading-none">
                          <button
                            type="button"
                            onClick={() => handleCheckOutDateChange(checkInDate)}
                            className="text-[9.5px] leading-none text-indigo-700 hover:text-indigo-900 underline font-mono cursor-pointer"
                            title="Set same-day hourly stay"
                          >
                            + Same-Day Stay
                          </button>
                          <span className="text-slate-300 leading-none">|</span>
                          <button
                            type="button"
                            onClick={() => handleCheckOutDateChange('')}
                            className="text-[9.5px] leading-none text-amber-700 hover:text-amber-900 underline font-mono cursor-pointer"
                          >
                            Open Stay
                          </button>
                        </div>
                      ) : (
                        <span className="text-[9.5px] leading-none text-amber-600 font-bold font-mono">(Open Stay)</span>
                      )}
                    </div>
                    <input
                      type="date"
                      value={checkOutDate}
                      onWheel={(e) => e.currentTarget.blur()}
                      onChange={(e) => handleCheckOutDateChange(e.target.value)}
                      onBlur={handleCheckOutDateBlur}
                      className="w-full h-9 px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900"
                    />
                  </div>
                </div>

                {/* Same-Day / Hourly Stay Duration Options (Shown only when Arrival Date === Departure Date) */}
                {checkInDate && checkOutDate && checkInDate === checkOutDate && (
                  <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50/70 via-indigo-50/60 to-purple-50/50 border border-indigo-200/80 space-y-2 animate-fadeIn">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10.5px] font-mono font-extrabold uppercase px-2 py-0.5 rounded bg-indigo-700 text-white tracking-wider">
                          ⚡ Day-Use / Hourly Stay (Same Date)
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          (Check-in &amp; Check-out on {checkInDate})
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded-full">
                        Duration Optional (Not Mandatory)
                      </span>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                      <div className="flex items-center gap-2">
                        <label className="text-[10px] font-mono font-bold uppercase text-slate-700 whitespace-nowrap">
                          Stay Hours:
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={stayHours}
                          onChange={(e) => {
                            const val = e.target.value;
                            setStayHours(val === '' ? '' : Math.max(1, Math.min(24, parseInt(val, 10) || 1)));
                          }}
                          placeholder="e.g. 3"
                          className="w-24 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                        <span className="text-xs font-mono text-slate-500">Hours</span>
                      </div>

                      {/* Quick Select Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] font-mono text-slate-500 mr-1">Quick Select:</span>
                        {[2, 3, 4, 6, 8, 12].map((hrs) => (
                          <button
                            key={hrs}
                            type="button"
                            onClick={() => setStayHours(hrs)}
                            className={`px-2 py-1 text-[10px] font-mono font-bold rounded-md border transition-all cursor-pointer ${
                              stayHours === hrs
                                ? 'bg-indigo-700 text-white border-indigo-800 shadow-2xs'
                                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                            }`}
                          >
                            {hrs}h
                          </button>
                        ))}
                        {stayHours !== '' && (
                          <button
                            type="button"
                            onClick={() => setStayHours('')}
                            className="text-[10px] font-mono text-rose-600 hover:text-rose-800 underline ml-1 cursor-pointer"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 italic">
                      Guest ko agar confirm duration nahi pata, to isse blank chhod sakte hain (Not Mandatory).
                    </p>
                  </div>
                )}

                {/* 2. No. of Rooms & No. of Night */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div className="space-y-1">
                    <div className="min-h-[22px] flex items-center justify-between gap-2">
                      <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">No. of Rooms *</label>
                      {selectedRoomList.length > 0 && (
                        <span className="text-[10px] leading-none font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold">
                          {selectedRoomList.length} Room{selectedRoomList.length > 1 ? 's' : ''} Selected
                        </span>
                      )}
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={numberOfRooms}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleNumberOfRoomsChange(parseInt(e.target.value, 10) || 1)}
                      className="w-full h-9 px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-900 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="min-h-[22px] flex items-center justify-between">
                      <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                        No. of Night {!checkOutDate ? '(Open Stay)' : ''}
                      </label>
                    </div>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={calNights()}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => handleNightsInputChange(parseInt(e.target.value, 10) || 1)}
                      className="w-full h-9 px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-900 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                  </div>
                </div>

                {/* 3. Choose Rooms (Category-Wise Room Picker) */}
        <ReservationRooms model={model} />

                {/* 4. No. of Person — Male, Female, Child */}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                    No. of Person — Male / Female / Child
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    <div className="flex items-center gap-2 border border-luxury-brown-200 rounded-lg px-3 py-1.5 bg-white">
                      <span className="text-xs font-bold text-slate-700">Male:</span>
                      <input
                        type="number"
                        min={0}
                        value={maleCount}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const m = Math.max(0, parseInt(e.target.value, 10) || 0);
                          setMaleCount(m);
                          const totAd = Math.max(1, m + (Number(femaleCount) || 0));
                          setAdults(totAd);
                          if (!isMultiRoomMode) {
                            setBookingPrice(computeAutoPriceForStay(roomPrice, Math.max(1, calNights()), totAd, Number(childCount) || 0, activeMatchedRoom, hasExtraBed, extraBedCount, extraBedRate));
                          }
                        }}
                        className="w-full text-xs font-mono font-bold text-luxury-brown-900 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2 border border-luxury-brown-200 rounded-lg px-3 py-1.5 bg-white">
                      <span className="text-xs font-bold text-slate-700">Female:</span>
                      <input
                        type="number"
                        min={0}
                        value={femaleCount}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const f = Math.max(0, parseInt(e.target.value, 10) || 0);
                          setFemaleCount(f);
                          const totAd = Math.max(1, (Number(maleCount) || 0) + f);
                          setAdults(totAd);
                          if (!isMultiRoomMode) {
                            setBookingPrice(computeAutoPriceForStay(roomPrice, Math.max(1, calNights()), totAd, Number(childCount) || 0, activeMatchedRoom, hasExtraBed, extraBedCount, extraBedRate));
                          }
                        }}
                        className="w-full text-xs font-mono font-bold text-luxury-brown-900 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2 border border-luxury-brown-200 rounded-lg px-3 py-1.5 bg-white">
                      <span className="text-xs font-bold text-slate-700">Child:</span>
                      <input
                        type="number"
                        min={0}
                        value={childCount}
                        onFocus={(e) => e.target.select()}
                        onChange={(e) => {
                          const c = Math.max(0, parseInt(e.target.value, 10) || 0);
                          setChildCount(c);
                          setChildren(c);
                          if (!isMultiRoomMode) {
                            setBookingPrice(computeAutoPriceForStay(roomPrice, Math.max(1, calNights()), Number(adults) || 1, c, activeMatchedRoom, hasExtraBed, extraBedCount, extraBedRate));
                          }
                        }}
                        className="w-full text-xs font-mono font-bold text-luxury-brown-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>



                {/* 6. Rate — Sgl [ ] Dbl [ ] Extra Bed [ ] (+ Total Tariff) */}
                {!isMultiRoomMode ? (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                        Rate — Sgl / Dbl / Extra Bed
                      </label>
                      <button
                        type="button"
                        onClick={handleRenewReservationPrice}
                        title="Renew/Reset room rate back to standard catalog rate (Point 6)"
                        className="text-[10px] font-mono font-bold text-amber-700 hover:text-amber-900 bg-amber-100/70 hover:bg-amber-200/80 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      >
                        ↺ Renew Price
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Sgl Rate (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={singleRate}
                          onWheel={(e) => e.currentTarget.blur()}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setSingleRate(val);
                            if (occupancyType === 'Single') {
                              setRoomPrice(val);
                              setBookingPrice(computeAutoPriceForStay(val, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, activeMatchedRoom, hasExtraBed, extraBedCount, extraBedRate));
                            }
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono font-bold bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Dbl Rate (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={doubleRate}
                          onWheel={(e) => e.currentTarget.blur()}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setDoubleRate(val);
                            if (occupancyType === 'Double') {
                              setRoomPrice(val);
                              setBookingPrice(computeAutoPriceForStay(val, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, activeMatchedRoom, hasExtraBed, extraBedCount, extraBedRate));
                            }
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono font-bold bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Extra Bed (₹)</label>
                        <input
                          type="number"
                          min={0}
                          value={extraBedRate}
                          onWheel={(e) => e.currentTarget.blur()}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            setExtraBedRate(val);
                            if (hasExtraBed) {
                              setBookingPrice(
                                computeAutoPriceForStay(roomPrice, Math.max(1, calNights()), Number(adults) || 1, Number(children) || 0, activeMatchedRoom, true, extraBedCount, val)
                              );
                            }
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono font-bold bg-white"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-luxury-gold-700 block uppercase font-bold">
                          Total ({calNights()} Night{calNights() === 1 ? '' : 's'}) ₹
                        </label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={bookingPrice}
                          onWheel={(e) => e.currentTarget.blur()}
                          onFocus={(e) => e.target.select()}
                          onChange={(e) => setBookingPrice(parseInt(e.target.value, 10) || 0)}
                          className="w-full px-2.5 py-1.5 border border-luxury-gold-500 rounded text-xs font-mono font-extrabold bg-white text-luxury-brown-950"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-gold-700 block uppercase font-bold">
                      Total Room Amount ({multiRoomSelections.length} Rooms × {calNights()} Night{calNights() === 1 ? '' : 's'}) ₹
                    </label>
                    <input
                      type="number"
                      min={1}
                      required
                      value={bookingPrice}
                      onWheel={(e) => e.currentTarget.blur()}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => setBookingPrice(parseInt(e.target.value, 10) || 0)}
                      className="w-full px-3 py-1.5 border border-luxury-gold-500 rounded-lg text-xs font-mono font-extrabold bg-white text-luxury-brown-950"
                    />
                  </div>
                )}

                {/* 6B. Available Extra Services / Optional Hotel Services */}
        <ReservationCharges model={model} />

                {/* 7. Tax Mode (With GST vs No GST) + Advance Payment Mode & Rupees */}
        <ReservationPayments model={model} />

                {/* 8. Description */}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Enter booking description / remarks..."
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900 resize-none"
                  />
                </div>
              </div>
    </>
  );
}
