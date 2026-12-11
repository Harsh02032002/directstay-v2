import React from 'react';
import { ShieldAlert, Clock } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function LegacyStayDates({ model }: { model: ScreenModel }) {
  const {
    checkInDate, handleArrivalDateChange, arrivalTime, setArrivalTime, checkOutDate, stayNights,
    setCheckOutDate, handleDepartureDateChange, departureTime, earlyCheckInInfo, hotelSettings,
    applyEarlyCheckInCharge, setApplyEarlyCheckInCharge, earlyCheckInCustomRate,
    setEarlyCheckInCustomRate,
  } = model;

  return (
    <>
                <div className="space-y-3 border-t border-dashed border-luxury-brown-100 pt-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 items-end">
                    <div className="space-y-1">
                      <div className="min-h-[20px] flex items-center">
                        <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Arrival Date *</label>
                      </div>
                      <input
                        type="date"
                        required
                        value={checkInDate}
                        onChange={(e) => handleArrivalDateChange(e.target.value)}
                        className="w-full h-10 px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-mono focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="min-h-[20px] flex items-center">
                        <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">Arrival Time *</label>
                      </div>
                      <input
                        type="text"
                        required
                        value={arrivalTime}
                        onChange={(e) => setArrivalTime(e.target.value)}
                        placeholder="e.g. 12:00 PM"
                        className="w-full h-10 px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-mono focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="min-h-[20px] flex items-center justify-between gap-1">
                        <label className="text-xs font-mono text-luxury-brown-600 block uppercase font-bold">
                          Departure Date (Nights: {checkOutDate ? stayNights : 1})
                        </label>
                        {checkOutDate ? (
                          <button
                            type="button"
                            onClick={() => setCheckOutDate('')}
                            className="text-[10px] leading-none text-amber-700 hover:text-amber-900 underline font-mono cursor-pointer"
                          >
                            Leave Blank (Open Stay)
                          </button>
                        ) : (
                          <span className="text-[10px] leading-none text-amber-600 font-bold font-mono">
                            (Blank / Open Stay)
                          </span>
                        )}
                      </div>
                      <input
                        type="date"
                        value={checkOutDate}
                        onChange={(e) => handleDepartureDateChange(e.target.value)}
                        className="w-full h-10 px-3 py-2 border border-luxury-brown-200 rounded-lg text-sm bg-white text-luxury-brown-950 font-mono focus:ring-1 focus:ring-[color:var(--ds-accent-2,#C5A059)] focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Hourly / Same-Day Stay & Early Check-In Alerts */}
                  {checkOutDate && checkInDate === checkOutDate && (
                    <div className="p-2.5 bg-purple-50 border border-purple-200 rounded-lg text-purple-900 text-xs flex items-center gap-2">
                      <Clock className="w-4 h-4 text-purple-600 shrink-0" />
                      <div>
                        <strong>Same-Day / Short Hourly Stay:</strong> Guest checking in and checking out on the same date ({checkInDate}) from <strong>{arrivalTime}</strong> to <strong>{departureTime}</strong>.
                      </div>
                    </div>
                  )}

                  {earlyCheckInInfo.isEarly && (
                    <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-amber-950 text-xs space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
                          <div>
                            <strong>⚡ Early Check-In Detected:</strong> Arrival at <strong>{arrivalTime}</strong> is before standard check-in ({hotelSettings?.checkInTime || '12:00 PM'}) by <strong>{earlyCheckInInfo.earlyHours} or(s)</strong>.
                          </div>
                        </div>
                        <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-amber-300 cursor-pointer font-bold text-amber-900 select-none shadow-2xs">
                          <input
                            type="checkbox"
                            checked={applyEarlyCheckInCharge}
                            onChange={(e) => setApplyEarlyCheckInCharge(e.target.checked)}
                            className="w-4 h-4 accent-amber-600 rounded cursor-pointer"
                          />
                          <span>Apply Early Check-In Surcharge</span>
                        </label>
                      </div>

                      {applyEarlyCheckInCharge ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-amber-200 text-xs font-mono">
                          <span className="text-amber-900 font-semibold">
                            Surcharge ({earlyCheckInInfo.earlyHours}h @ ₹{Number(hotelSettings?.earlyCheckInHourlyRate) || 0}/h):
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold">₹</span>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={earlyCheckInCustomRate !== '' ? earlyCheckInCustomRate : earlyCheckInInfo.chargeAmount}
                              onChange={(e) => setEarlyCheckInCustomRate(e.target.value === '' ? '' : Math.max(0, Number(e.target.value)))}
                              className="w-20 px-2 py-0.5 rounded border border-amber-400 bg-white font-bold text-amber-950"
                            />
                            <button
                              type="button"
                              onClick={() => setApplyEarlyCheckInCharge(false)}
                              className="text-[10px] text-rose-700 hover:text-rose-900 underline ml-1 cursor-pointer font-sans"
                            >
                              Waive Surcharge (₹0)
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="text-[11px] text-emerald-800 font-medium italic pt-1 border-t border-amber-200/60 flex items-center justify-between">
                          <span>✓ Early check-in surcharge waived (Included in agreed room tariff at ₹0 extra).</span>
                          <button
                            type="button"
                            onClick={() => setApplyEarlyCheckInCharge(true)}
                            className="text-[10px] text-amber-800 hover:text-amber-950 underline font-bold cursor-pointer font-sans not-italic"
                          >
                            + Add Surcharge (+₹{earlyCheckInInfo.chargeAmount})
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Water bottle section removed as requested by user - water bottles logged in Guest Services */}

                </div>
    </>
  );
}
