import React from 'react';
import { BookingSource } from '@directstay/shared/types/pms';
import type { ScreenModel } from '../types';

export default function ReservationGuestDetails({ model }: { model: ScreenModel }) {
  const {
    bookingDateInput, setBookingDateInput, bookingSource, setBookingSource, setSelectedAgentId,
    setCommissionValue, transactionId, setTransactionId, selectedAgentId, setShowQuickAddAgent,
    showQuickAddAgent, quickAgentName, setQuickAgentName, quickAgentMobile, setQuickAgentMobile,
    quickAgentCommVal, setQuickAgentCommVal, handleQuickAddTravelAgent, travelAgents, setCommissionType,
    commissionType, commissionValue, isStatusConfirmedForComm, rawCalculatedCommission,
  } = model;

  return (
    <>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                <span className="text-[11px] font-mono font-extrabold uppercase tracking-wider text-[#263449] block border-b border-slate-200 pb-1.5">
                  (A) Reservation Information :-
                </span>

                {/* Row 1: Booking Date & Booking Source (in 1 single line) */}
                <div className="grid grid-cols-2 gap-3 items-end">
                  <div className="space-y-1">
                    <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                      Booking Date
                    </label>
                    <input
                      type="date"
                      value={bookingDateInput}
                      onChange={(e) => setBookingDateInput(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-mono text-luxury-brown-600 block uppercase font-bold">
                        Booking Source
                      </label>
                      <span className="text-[10px] font-mono text-slate-500">
                        Active: <strong className="text-[color:var(--ds-accent-dark,#8B691E)]">{bookingSource}</strong>
                      </span>
                    </div>

                    {(() => {
                      const isOtaSelected =
                        ['MakeMyTrip', 'Goibibo', 'Booking.com', 'Agoda', 'Airbnb', 'OYO', 'Expedia', 'OTA', 'Other OTA'].includes(bookingSource) ||
                        (!['Direct', 'Walk-in', 'Corporate', 'Phone', 'Website', 'Travel Agent'].includes(bookingSource) && bookingSource !== '');
                      const mainBookingSource: 'Direct' | 'Walk-in' | 'Corporate' | 'Travel Agent' | 'OTA' =
                        bookingSource === 'Travel Agent'
                          ? 'Travel Agent'
                          : bookingSource === 'Walk-in'
                          ? 'Walk-in'
                          : bookingSource === 'Corporate'
                          ? 'Corporate'
                          : isOtaSelected
                          ? 'OTA'
                          : 'Direct';

                      return (
                        <select
                          value={mainBookingSource}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'Direct' || val === 'Walk-in' || val === 'Corporate') {
                              setBookingSource(val as BookingSource);
                              setSelectedAgentId('');
                              setCommissionValue(0);
                            } else if (val === 'Travel Agent') {
                              setBookingSource('Travel Agent');
                            } else if (val === 'OTA') {
                              setBookingSource('MakeMyTrip');
                              setSelectedAgentId('');
                              setCommissionValue(0);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-bold bg-white text-luxury-brown-900 focus:outline-none focus:border-luxury-gold-500"
                        >
                          <option value="Direct">Individual / Direct</option>
                          <option value="Walk-in">Walk-in</option>
                          <option value="Corporate">Corporate</option>
                          <option value="Travel Agent">Travel Agent</option>
                          <option value="OTA">OTA (MakeMyTrip, Booking, etc.)</option>
                        </select>
                      );
                    })()}
                  </div>
                </div>

                {/* Dedicated Online Travel Partner (OTA) Details (Shown when OTA is selected) */}
                {['MakeMyTrip', 'Goibibo', 'Booking.com', 'Agoda', 'Airbnb', 'OYO', 'Expedia', 'OTA', 'Other OTA'].includes(bookingSource) && (
                  <div className="p-3 rounded-xl bg-[#FFFDF7] border border-indigo-300/70 space-y-2.5 animate-fadeIn">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-indigo-100 pb-2">
                      <span className="text-[11px] font-mono font-extrabold uppercase text-indigo-950 flex items-center gap-1.5">
                        🌐 Online Travel Partner (OTA) Details
                      </span>
                      <span className="text-[10px] font-mono font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 px-2 py-0.5 rounded">
                        OTA: {bookingSource}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">
                          Select OTA Platform *
                        </label>
                        <select
                          value={['MakeMyTrip', 'Goibibo', 'Booking.com', 'Agoda', 'Airbnb', 'OYO', 'Expedia'].includes(bookingSource) ? bookingSource : 'Other OTA'}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === 'Other OTA') {
                              setBookingSource('Other OTA');
                            } else {
                              setBookingSource(val as BookingSource);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-bold text-slate-800 focus:border-indigo-500 focus:outline-none"
                        >
                          <option value="MakeMyTrip">MakeMyTrip</option>
                          <option value="Goibibo">Goibibo</option>
                          <option value="Booking.com">Booking.com</option>
                          <option value="Agoda">Agoda</option>
                          <option value="Airbnb">Airbnb</option>
                          <option value="OYO">OYO Rooms</option>
                          <option value="Expedia">Expedia</option>
                          <option value="Other OTA">Other OTA / Custom</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">
                          OTA Booking ID / Ref # (Optional)
                        </label>
                        <input
                          type="text"
                          value={transactionId}
                          onChange={(e) => setTransactionId(e.target.value)}
                          placeholder="e.g. MMT-1029482 / BKG-8472"
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono bg-white text-slate-900 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    {/* Quick Select Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-mono text-slate-500 mr-1">Quick Select:</span>
                      {['MakeMyTrip', 'Goibibo', 'Booking.com', 'Agoda', 'Airbnb', 'OYO', 'Expedia'].map((ota) => (
                        <button
                          key={ota}
                          type="button"
                          onClick={() => setBookingSource(ota as BookingSource)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all cursor-pointer ${
                            bookingSource === ota
                              ? 'bg-indigo-700 text-white border-indigo-800 shadow-2xs'
                              : 'bg-white text-indigo-900 border-indigo-200 hover:bg-indigo-100/50'
                          }`}
                        >
                          {ota}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Travel Agent & Commission Selector (Shown when Travel Agent source is selected) */}
                {(bookingSource === 'Travel Agent' || Boolean(selectedAgentId)) && (
                  <div className="p-3 rounded-xl bg-[#FFFDF7] border border-[color:var(--ds-accent,#C49A3A)]/40 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-mono font-extrabold uppercase text-[color:var(--ds-accent-dark,#8B691E)]">
                        Travel Agent &amp; Commission
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowQuickAddAgent(!showQuickAddAgent)}
                        className="text-[10px] font-mono font-bold px-2.5 py-1 rounded-md bg-[#FBF4E0] hover:bg-[#F3E2B3] text-[color:var(--ds-accent-dark,#8B691E)] border border-[color:var(--ds-accent,#C49A3A)]/40 cursor-pointer"
                      >
                        {showQuickAddAgent ? 'Cancel' : '+ Add New Travel Agent'}
                      </button>
                    </div>

                    {showQuickAddAgent && (
                      <div className="p-3 rounded-lg bg-white border border-[color:var(--ds-accent,#C49A3A)]/40 grid grid-cols-1 sm:grid-cols-5 gap-2 items-end">
                        <div className="sm:col-span-2 space-y-1">
                          <label className="text-[10px] font-mono font-bold text-slate-600 block">Agent Name *</label>
                          <input
                            type="text"
                            value={quickAgentName}
                            onChange={(e) => setQuickAgentName(e.target.value)}
                            placeholder="e.g. Rajesh Travels"
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono font-bold text-slate-600 block">Mobile</label>
                          <input
                            type="tel"
                            value={quickAgentMobile}
                            onChange={(e) => setQuickAgentMobile(e.target.value.replace(/\D/g, ''))}
                            placeholder="9876543210"
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono font-bold text-slate-600 block">Default Comm %</label>
                          <input
                            type="number"
                            min={0}
                            value={quickAgentCommVal}
                            onChange={(e) => setQuickAgentCommVal(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-slate-200 rounded text-xs font-mono"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleQuickAddTravelAgent}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded cursor-pointer"
                        >
                          Save Agent
                        </button>
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                      <div className="space-y-1">
                        <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Select Travel Agent</label>
                        <select
                          value={selectedAgentId}
                          onChange={(e) => {
                            const agId = e.target.value;
                            setSelectedAgentId(agId);
                            const found = travelAgents.find(a => a.id === agId);
                            if (found) {
                              setCommissionType(found.commissionType || 'percentage');
                              setCommissionValue(Number(found.commissionValue) || 0);
                            } else {
                              setCommissionValue(0);
                            }
                          }}
                          className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-semibold"
                        >
                          <option value="">— Select Agent —</option>
                          {travelAgents.filter(a => a.status !== 'Inactive').map(ag => (
                            <option key={ag.id} value={ag.id}>
                              {ag.name}{ag.agencyName && ag.agencyName !== ag.name ? ` (${ag.agencyName})` : ''} — {ag.commissionType === 'fixed' ? `₹${Number(ag.commissionValue) || 0}` : `${Number(ag.commissionValue) || 0}%`}
                            </option>
                          ))}
                        </select>
                      </div>

                      {selectedAgentId && (
                        <>
                          <div className="space-y-1">
                            <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Commission</label>
                            <div className="flex gap-1.5">
                              <select
                                value={commissionType}
                                onChange={(e) => setCommissionType(e.target.value as 'percentage' | 'fixed')}
                                className="px-2 py-1.5 border border-slate-200 rounded-lg text-xs bg-white font-bold"
                              >
                                <option value="percentage">%</option>
                                <option value="fixed">₹</option>
                              </select>
                              <input
                                type="number"
                                min={0}
                                step="any"
                                value={commissionValue}
                                onChange={(e) => setCommissionValue(Math.max(0, parseFloat(e.target.value) || 0))}
                                className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg text-xs font-mono font-bold bg-white"
                              />
                            </div>
                          </div>

                          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5 text-xs font-mono flex items-center justify-between">
                            <span className="text-emerald-800 font-semibold">
                              {isStatusConfirmedForComm ? 'Commission:' : 'Est. Comm:'}
                            </span>
                            <strong className="text-emerald-700 text-sm">
                              ₹{rawCalculatedCommission.toLocaleString('en-IN')}
                            </strong>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}

              </div>
    </>
  );
}
