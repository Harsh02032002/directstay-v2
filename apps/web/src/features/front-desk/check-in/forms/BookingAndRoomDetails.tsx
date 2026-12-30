import React from 'react';
import EventBanquetHallPanel from './EventBanquetHallPanel';
import { BookingSource } from '@directstay/shared/types/pms';
import { UserCheck, Search, Clock } from 'lucide-react';
import TimePicker12h from '../../../../shared/ui/TimePicker12h';
import { getFutureDateStr, to24hTime, getIstNowParts, formatDdmmyyyy } from '../utils/checkInDates';
import type { ScreenModel } from '../types';
import SingleRoomDetails from '../forms/SingleRoomDetails';
import GroupRoomDetails from '../forms/GroupRoomDetails';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function BookingAndRoomDetails({ model }: { model: ScreenModel }) {
  const {
    isSameDayStay, setCheckOutDate, checkInDate, todayIstStr, setStayHours, arrivalTime, departureTime,
    handleSelectStayHours, isFutureAdvanceArrival, showAdvanceLookup, selectedBooking, editingCheckIn,
    arrivalQueueFilter, todayEligibleReservations, filterArrivalDate, dateEligibleReservations,
    eligibleReservations, setArrivalQueueFilter, setFilterArrivalDate, setSelectedBooking, resSearchQuery,
    setResSearchQuery, bookings, handleSelectAdvanceBooking, filteredEligibleReservations,
    handleArrivalDateChange, handleArrivalDateBlur, handleArrivalTimeChange, checkOutDate,
    handleDepartureDateChange, handleDepartureDateBlur, handleDepartureTimeChange, stayHours,
    computedStayHours, stayNights, walkInBookingSource, setWalkInBookingSource, setSelectedAgentId,
    earlyCheckInInfo, hasSavedEarlyCheckIn, applyEarlyCheckInCharge, setApplyEarlyCheckInCharge,
    hotelSettings, earlyCheckInCustomRate, setEarlyCheckInCustomRate, selectedAgentId,
    handleSelectTravelAgent, travelAgents, commissionType, setCommissionType, commissionValue,
    setCommissionValue, computedAgentCommission, bookingCategory, companyName, setCompanyName,
    checkInGstMode, gstPercent, gstNumber, setGstNumber, setCheckInMode, checkInMode, groupRooms,
    handleAddGroupRoom, groupName, setGroupName, eventVenueName, setEventVenueName, hallOnly, hallDays,
  } = model;

  return (
    <>
                  <section className="bg-white border border-[#DCE3EC] rounded-2xl shadow-xs p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm sm:text-base font-serif font-bold text-[#263449]">
                          {hallOnly ? 'Event dates & hall' : <>Stay &amp; rate</>}
                        </h3>
                        <p className="text-xs text-slate-500">
                          {hallOnly
                            ? 'Event from date to date (Asia/Kolkata • DD-MM-YYYY). No room is needed for a hall-only booking.'
                            : 'Stay dates (Asia/Kolkata • DD-MM-YYYY), room allocation, meal plan & rate plan'}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {isSameDayStay ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCheckOutDate(getFutureDateStr(1, checkInDate || todayIstStr));
                              setStayHours('');
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-300 text-indigo-900 text-xs font-mono font-bold hover:bg-indigo-100 transition-all cursor-pointer shadow-xs"
                            title="Switch to overnight stay (1 night)"
                          >
                            <span>🌙 Switch to Overnight (1 Night)</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setCheckOutDate(checkInDate);
                              setStayHours(3);
                              const in24 = to24hTime(arrivalTime, getIstNowParts().hhmm);
                              const out24 = to24hTime(departureTime, '18:00');
                              if (out24 <= in24) {
                                handleSelectStayHours(3);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 border border-[color:var(--ds-accent,#C49A3A)]/60 text-amber-900 text-xs font-mono font-bold hover:bg-amber-100 transition-all cursor-pointer shadow-xs"
                            title="Set same-day hourly stay"
                          >
                            <span>⚡ Same-Day Stay</span>
                          </button>
                        )}
                        {isFutureAdvanceArrival && (
                          <span className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-mono font-bold">
                            Advance Booking Mode • Room stays Available until Check-In
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Optional Existing Advance Reservation Selector */}
                    {(showAdvanceLookup || selectedBooking) && !editingCheckIn && !hallOnly && (
                      <div className="space-y-2.5 bg-[#FDF8ED] p-3.5 rounded-xl border border-[#D4AD50]">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] font-mono font-bold uppercase text-[color:var(--ds-accent-dark,#8B691E)] flex items-center gap-1.5">
                            <UserCheck className="w-3.5 h-3.5" />
                            {arrivalQueueFilter === 'today'
                              ? `Today's Advance Arrivals (${todayEligibleReservations.length})`
                              : arrivalQueueFilter === 'date'
                              ? `Advance Arrivals for ${formatDdmmyyyy(filterArrivalDate)} (${dateEligibleReservations.length})`
                              : `All Advance Bookings (${eligibleReservations.length})`}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                            <button
                              type="button"
                              onClick={() => setArrivalQueueFilter('all')}
                              className={`px-2 py-1 rounded font-bold cursor-pointer ${
                                arrivalQueueFilter === 'all' ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white' : 'bg-white border border-[#DCE3EC] text-slate-700'
                              }`}
                            >
                              All ({eligibleReservations.length})
                            </button>
                            <button
                              type="button"
                              onClick={() => setArrivalQueueFilter('today')}
                              className={`px-2 py-1 rounded font-bold cursor-pointer ${
                                arrivalQueueFilter === 'today' ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white' : 'bg-white border border-[#DCE3EC] text-slate-700'
                              }`}
                            >
                              Today ({todayEligibleReservations.length})
                            </button>
                            <input
                              type="date"
                              value={filterArrivalDate}
                              onChange={e => {
                                setFilterArrivalDate(e.target.value);
                                setArrivalQueueFilter('date');
                              }}
                              className="px-2 py-0.5 rounded border border-[#DCE3EC] bg-white text-[11px] font-mono font-bold"
                            />
                            {selectedBooking && (
                              <button
                                type="button"
                                onClick={() => setSelectedBooking(null)}
                                className="px-2 py-1 rounded bg-amber-50 text-amber-700 border border-slate-200 font-bold cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                          <div className="relative">
                            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={resSearchQuery}
                              onChange={e => setResSearchQuery(e.target.value)}
                              placeholder="Booking ID, Name or Mobile..."
                              className="w-full pl-8 pr-2.5 py-1.5 border border-[#DCE3EC] rounded-lg text-xs bg-white font-mono"
                            />
                          </div>
                          <div className="md:col-span-2">
                            <select
                              value={selectedBooking?.id || ''}
                              onChange={e => {
                                const found = bookings.find(b => b.id === e.target.value);
                                if (found) handleSelectAdvanceBooking(found);
                                else setSelectedBooking(null);
                              }}
                              className="w-full px-3 py-1.5 border border-[#C2CDD9] rounded-lg text-xs bg-white font-bold text-[#263449]"
                            >
                              <option value="">
                                {filteredEligibleReservations.length === 0
                                  ? "-- No pending advance bookings found (switch to 'All' to view all dates) --"
                                  : '-- Select Advance Booking to Auto-Fill --'}
                              </option>
                              {filteredEligibleReservations.map(b => (
                                <option key={b.id} value={b.id}>
                                  {b.id} — {b.guestName} • Rm {b.roomNumber || 'TBD'} ({formatDdmmyyyy(b.checkInDate)} → {formatDdmmyyyy(b.checkOutDate)}) • Adv ₹{Number(b.advanceAmount || 0).toLocaleString('en-IN')}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Row 1: Arrival Date & Time | Departure Date & Time (Spacious 2-Column Row — Zero Overlap!) */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-end">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-[#263449]">
                            Choose Date <span className="text-[color:var(--ds-accent-dark,#A8812B)]">*</span>
                          </label>
                          <span className="text-[10px] font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)]">
                            {formatDdmmyyyy(checkInDate)} / {arrivalTime}
                          </span>
                        </div>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center">
                          <input
                            type="date"
                            required
                            value={checkInDate}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={e => handleArrivalDateChange(e.target.value)}
                            onBlur={handleArrivalDateBlur}
                            className="w-full min-w-0 px-2.5 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                          />
                          <TimePicker12h
                            value={arrivalTime}
                            onChange={(_, hhmm24) => handleArrivalTimeChange(hhmm24)}
                            title="Arrival Time (12-Hour AM / PM)"
                            className="py-0.5"
                          />
                        </div>
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <label className="text-xs font-bold text-[#263449] flex items-center gap-1.5">
                            <span>Departure</span>
                            <span className="text-[color:var(--ds-accent-dark,#A8812B)]">*</span>
                            {isSameDayStay && (
                              <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100 border border-amber-300 px-1.5 py-0.2 rounded">
                                Same-Day
                              </span>
                            )}
                          </label>
                          <span className="text-[10px] font-mono font-bold text-slate-600">
                            {formatDdmmyyyy(checkOutDate)} / {departureTime}
                          </span>
                        </div>
                        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 items-center">
                          <input
                            type="date"
                            required
                            value={checkOutDate}
                            onWheel={(e) => e.currentTarget.blur()}
                            onChange={e => handleDepartureDateChange(e.target.value)}
                            onBlur={handleDepartureDateBlur}
                            className="w-full min-w-0 px-2.5 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                          />
                          <TimePicker12h
                            value={departureTime}
                            onChange={(_, hhmm24) => handleDepartureTimeChange(hhmm24)}
                            title="Departure Time (12-Hour AM / PM)"
                            className="py-0.5"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Row 1b: Stay Duration (Nights/Hours) | Booking Source */}
                    <div className="grid grid-cols-1 sm:grid-cols-[140px_minmax(0,1fr)] gap-3 items-end">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">
                          {hallOnly ? 'Hall Days' : isSameDayStay ? 'Stay Duration (Hours)' : 'Stay Nights'}
                        </label>
                        <div className={`py-2 px-2.5 rounded-xl border text-center text-xs font-mono font-extrabold whitespace-nowrap ${
                          isSameDayStay
                            ? 'bg-amber-50 border-amber-300 text-amber-900 shadow-2xs'
                            : 'border-[#DCE3EC] bg-[#F4F6F9] text-[#263449]'
                        }`}>
                          {hallOnly
                            ? `${hallDays} Day${hallDays > 1 ? 's' : ''}`
                            : isSameDayStay
                            ? `${stayHours || computedStayHours || 3} hrs`
                            : `${stayNights} Night${stayNights > 1 ? 's' : ''}`}
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="text-xs font-bold text-[#263449] block">
                          Booking Source <span className="text-[color:var(--ds-accent-dark,#A8812B)]">*</span>
                        </label>
                        <CustomizableSelect
                          value={walkInBookingSource}
                          onChange={e => {
                            const v = e.target.value as BookingSource;
                            setWalkInBookingSource(v);
                            if (v !== 'Travel Agent') setSelectedAgentId('');
                          }}
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-bold bg-white focus:border-[color:var(--ds-accent,#C49A3A)] focus:outline-none"
                        >
                          <option value="Walk-in">Walk-in / Direct</option>
                          <option value="Direct">Direct Desk</option>
                          <option value="Phone">Phone / WhatsApp</option>
                          <option value="Website">Hotel Website</option>
                          <option value="OTA">OTA (MakeMyTrip / Booking.com)</option>
                          <option value="Travel Agent">Travel Agent</option>
                          <option value="Corporate">Corporate</option>
                          <option value="Other">Other</option>
                        </CustomizableSelect>
                      </div>
                    </div>

                    {/* Same-Day / Hourly Stay Duration Options (Shown when Check-In Date === Departure Date) */}
                    {isSameDayStay && !hallOnly && (
                      <div className="p-3 rounded-xl bg-gradient-to-r from-amber-50/80 via-indigo-50/60 to-purple-50/50 border border-indigo-200 space-y-2 animate-fadeIn">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10.5px] font-mono font-extrabold uppercase px-2 py-0.5 rounded bg-indigo-700 text-white tracking-wider">
                              ⚡ Day-Use / Hourly Stay (Same Date)
                            </span>
                            <span className="text-[10px] font-mono text-slate-600">
                              (Check-in &amp; Check-out on {formatDdmmyyyy(checkInDate)})
                            </span>
                          </div>
                          <span className="text-[10px] font-mono font-bold text-amber-800 bg-amber-100/90 border border-amber-300 px-2 py-0.5 rounded-full">
                            Duration: {stayHours || computedStayHours || 3} Hours
                          </span>
                        </div>

                        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-mono font-bold uppercase text-slate-700 whitespace-nowrap">
                              Stay Hours:
                            </label>
                            <input
                              type="number"
                              min={1}
                              max={24}
                              value={stayHours}
                              onChange={e => {
                                const v = e.target.value;
                                if (v === '') {
                                  setStayHours('');
                                } else {
                                  handleSelectStayHours(Math.max(1, Math.min(24, parseInt(v, 10) || 1)));
                                }
                              }}
                              placeholder={String(computedStayHours || 3)}
                              className="w-20 px-2 py-1 border border-slate-300 rounded-lg text-xs font-mono font-bold bg-white text-slate-900 focus:border-indigo-500 focus:outline-none"
                            />
                            <span className="text-xs font-mono text-slate-600">Hours</span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[10px] font-mono text-slate-500 mr-1">Quick Select:</span>
                            {[2, 3, 4, 6, 8, 12].map(hrs => (
                              <button
                                key={hrs}
                                type="button"
                                onClick={() => handleSelectStayHours(hrs)}
                                className={`px-2 py-1 text-[10px] font-mono font-bold rounded-md border transition-all cursor-pointer ${
                                  (stayHours === hrs || (!stayHours && computedStayHours === hrs))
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
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Early Check-In Surcharge Detection & Editable Charge Toggle */}
                    {!hallOnly && (earlyCheckInInfo.isEarly || hasSavedEarlyCheckIn || applyEarlyCheckInCharge) && (
                      <div className="p-3.5 rounded-xl bg-gradient-to-r from-[#FFFDF7] via-[#FDF6E3] to-[#FAF0D7] border border-[#DFC07A] space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[#263449]">
                            <Clock className="w-4 h-4 text-[#B5822D] shrink-0" />
                            <span>
                              <strong>Early Check-In Detected:</strong> Arrival at{' '}
                              <strong className="font-mono text-[#7A5915]">{arrivalTime}</strong> is{' '}
                              <strong className="font-mono">{earlyCheckInInfo.earlyHours} hr(s)</strong> before standard check-in ({earlyCheckInInfo.standardTime}).
                            </span>
                          </div>
                          <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg bg-white border border-[#DFC07A] font-bold text-[#7A5915] cursor-pointer shadow-2xs">
                            <input
                              type="checkbox"
                              checked={applyEarlyCheckInCharge}
                              onChange={e => setApplyEarlyCheckInCharge(e.target.checked)}
                              className="w-4 h-4 accent-[color:var(--ds-accent,#C49A3A)] cursor-pointer"
                            />
                            <span>Apply Early Check-In Charge</span>
                          </label>
                        </div>

                        {applyEarlyCheckInCharge ? (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6D3A7]/70 font-mono">
                            <span className="text-[11px] text-[#7A5915] font-semibold">
                              {(hotelSettings?.earlyCheckInType || 'hourly') === 'fixed'
                                ? `Fixed Policy Fee: ₹${Number(hotelSettings?.earlyCheckInFixedRate || 0).toLocaleString('en-IN')}`
                                : `Hourly Policy: ${earlyCheckInInfo.earlyHours}h × ₹${Number(hotelSettings?.earlyCheckInHourlyRate || 0).toLocaleString('en-IN')}/hr`}
                              {' '}• Editable here:
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#263449]">₹</span>
                              <input
                                type="number"
                                step="any"
                                min={0}
                                value={earlyCheckInCustomRate !== '' ? earlyCheckInCustomRate : earlyCheckInInfo.chargeAmount}
                                onWheel={(e) => e.currentTarget.blur()}
                                onChange={e =>
                                  setEarlyCheckInCustomRate(
                                    e.target.value === '' ? '' : Math.max(0, Number(e.target.value) || 0)
                                  )
                                }
                                placeholder={String(earlyCheckInInfo.chargeAmount)}
                                className="w-24 px-2.5 py-1 border border-[color:var(--ds-accent,#C49A3A)] rounded-lg bg-white font-mono font-extrabold text-xs text-[#1F2937] focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setApplyEarlyCheckInCharge(false)}
                                className="text-[11px] font-sans font-bold text-rose-700 hover:underline cursor-pointer"
                              >
                                Waive
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E6D3A7]/60 text-[11px]">
                            <span className="text-emerald-800 font-medium">
                              ✓ Waived by default (₹0 extra added to room tariff).
                            </span>
                            <button
                              type="button"
                              onClick={() => setApplyEarlyCheckInCharge(true)}
                              className="text-[color:var(--ds-accent-dark,#8B691E)] hover:underline font-bold cursor-pointer"
                            >
                              + Add Early Charge (₹{earlyCheckInInfo.chargeAmount.toLocaleString('en-IN')})
                            </button>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Travel Agent / Partner (linked to Travel Agents master list) */}
                    {walkInBookingSource === 'Travel Agent' && (
                    <div className="grid grid-cols-2 md:grid-cols-12 gap-3 p-3 rounded-xl bg-[#F4F6F9]/70 border border-[#DCE3EC] items-end">
                      <div className="col-span-2 md:col-span-5 space-y-1">
                        <label className="text-[11px] font-bold text-[#263449] block">Travel Agent / OTA Partner</label>
                        <select
                          value={selectedAgentId}
                          onChange={e => handleSelectTravelAgent(e.target.value)}
                          className="w-full px-3 py-2 border border-[#DCE3EC] rounded-xl text-xs font-bold bg-white"
                        >
                          <option value="">Direct / No Agent</option>
                          {travelAgents
                            .filter(a => a.status !== 'Inactive' || a.id === selectedAgentId)
                            .map(a => (
                              <option key={a.id} value={a.id}>
                                {a.agencyName && a.agencyName !== a.name ? `${a.name} (${a.agencyName})` : a.name}
                              </option>
                            ))}
                        </select>
                        {travelAgents.length === 0 && (
                          <span className="text-[10px] text-amber-700 block">No agents found. Add agents under Front Desk → Travel Agents / Partners.</span>
                        )}
                      </div>
                      {selectedAgentId && (
                        <>
                          <div className="md:col-span-2 space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Commission</label>
                            <select
                              value={commissionType}
                              onChange={e => setCommissionType(e.target.value as 'percentage' | 'fixed')}
                              className="w-full px-2 py-2 border border-[#DCE3EC] rounded-xl text-xs font-bold bg-white"
                            >
                              <option value="percentage">%</option>
                              <option value="fixed">Fixed ₹</option>
                            </select>
                          </div>
                          <div className="md:col-span-2 space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Value</label>
                            <input
                              type="number"
                              step="any"
                              min={0}
                              value={commissionValue}
                              onChange={e => setCommissionValue(Math.max(0, Number(e.target.value) || 0))}
                              className="w-full px-2 py-2 border border-[#DCE3EC] rounded-xl text-xs font-mono font-bold bg-white"
                            />
                          </div>
                          <div className="md:col-span-3 text-right text-xs font-mono font-bold text-[color:var(--ds-accent-dark,#8B691E)] pb-2">
                            Agent commission: ₹{computedAgentCommission.toLocaleString('en-IN')}
                          </div>
                        </>
                      )}
                    </div>
                    )}

                    {/* Corporate Extra Row (shown when Corporate booking type selected) */}
                    {bookingCategory === 'corporate' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3.5 rounded-xl bg-[#F4F6F9] border border-[color:var(--ds-accent,#C49A3A)]/40">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#263449] block">Company / Corporate Name *</label>
                          <input
                            type="text"
                            value={companyName}
                            onChange={e => setCompanyName(e.target.value)}
                            placeholder="e.g. Tata Consultancy Services"
                            className="w-full px-3 py-2 border border-[#DCE3EC] rounded-lg text-xs bg-white font-semibold"
                          />
                        </div>
                        {checkInGstMode !== 'non_gst' && gstPercent > 0 && (
                          <div className="space-y-1">
                            <label className="text-[11px] font-bold text-[#263449] block">Company GSTIN</label>
                            <input
                              type="text"
                              value={gstNumber}
                              onChange={e => setGstNumber(e.target.value.toUpperCase())}
                              placeholder="e.g. 27ABCDE1234F1Z5"
                              className="w-full px-3 py-2 border border-[#DCE3EC] rounded-lg text-xs font-mono bg-white font-bold"
                            />
                          </div>
                        )}
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#263449] block">Room Allocation Mode</label>
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => setCheckInMode('single')}
                              className={`flex-1 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                                checkInMode === 'single'
                                  ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white border-[color:var(--ds-accent,#C49A3A)]'
                                  : 'bg-white text-slate-700 border-[#DCE3EC]'
                              }`}
                            >
                              Single Room
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setCheckInMode('group');
                                if (groupRooms.length === 0) handleAddGroupRoom();
                              }}
                              className={`flex-1 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                                checkInMode === 'group'
                                  ? 'bg-[color:var(--ds-accent,#C49A3A)] text-white border-[color:var(--ds-accent,#C49A3A)]'
                                  : 'bg-white text-slate-700 border-[#DCE3EC]'
                              }`}
                            >
                              Multi-Room
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Event / Banquet Extra Row */}
                    {bookingCategory === 'event' && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F4F6F9] border border-[color:var(--ds-accent,#C49A3A)]/40">
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#263449] block">Event / Function Name</label>
                          <input
                            type="text"
                            value={groupName}
                            onChange={e => setGroupName(e.target.value)}
                            placeholder="e.g. Sharma Wedding / Annual Conference"
                            className="w-full px-3 py-2 border border-[#DCE3EC] rounded-lg text-xs bg-white font-semibold"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-bold text-[#263449] block">Venue / Hall &amp; Catering Notes</label>
                          <input
                            type="text"
                            value={eventVenueName}
                            onChange={e => setEventVenueName(e.target.value)}
                            placeholder="e.g. Grand Banquet Hall + Lawn + Projector AV"
                            className="w-full px-3 py-2 border border-[#DCE3EC] rounded-lg text-xs bg-white"
                          />
                        </div>
                        <EventBanquetHallPanel model={model} />
                      </div>
                    )}

                    {/* ROOM CONFIGURATION BOX — STRICT INDIVIDUAL vs GROUP LOGIC (no rooms for hall-only) */}
                    {hallOnly ? null : checkInMode === 'single' ? (
                      /* INDIVIDUAL / SINGLE-ROOM BOX: NO Add Room / Add Group Rooms buttons! */
        <SingleRoomDetails model={model} />
                    ) : (
                      /* GROUP / MULTI-ROOM BOX: Shows + Add Room AND + Add Group Rooms + Rooming List */
        <GroupRoomDetails model={model} />
                    )}
                  </section>
    </>
  );
}
