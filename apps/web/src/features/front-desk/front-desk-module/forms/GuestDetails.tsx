import React from 'react';
import { CheckCircle2, ShieldCheck, Clock, Upload } from 'lucide-react';
import { GuestPerson } from '@directstay/shared/types/hub';
import { formatCurrency } from '../../../../shared/lib/formatters';
import { readFileAsCompressedDataUrl } from '../../../../shared/lib/imageCompression';
import { getIdInputHint, sanitizeIdNumberInput, validateIdProofNumber } from '@directstay/shared/validation/idValidation';
import type { ScreenModel } from '../types';
import GuestIdentification from '../forms/GuestIdentification';
import { CustomizableSelect } from '../../../../shared/ui/CustomizableSelect';

export default function GuestDetails({ model }: { model: ScreenModel }) {
  const {
    editingId, normalizedSubTab, onSubTabChange, setBookingType, bookingType, gstInvoice, setGstInvoice,
    configuredRoomGst, checkInDayName, checkInDate, setCheckInDate, checkOutDate, setCheckOutDate,
    isOpenStay, checkOutDayName, nights, numGuests, setNumGuests, extraBeds, setExtraBeds,
    extraPersonRate, setExtraPersonRate, totalBaseOccupancy, totalRoomsCount, extraPaxCount,
    extraPaxSubtotal, extraPaxRatePerNight, setIsOpenStay, companyName, setCompanyName, companyGst,
    setCompanyGst, mobile, setMobile, customerName, setCustomerName, email, setEmail, address, setAddress,
    comingFrom, setComingFrom, goingTo, setGoingTo, tourNo, setTourNo, primaryDocImage, primaryDocType,
    setPrimaryDocType, primaryDocNumber, setPrimaryDocNumber, setPrimaryDocImage,
  } = model;

  return (
    <>
            <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
                    {editingId
                      ? 'Modify Existing Reservation'
                      : normalizedSubTab === 'walkin'
                      ? 'Instant Walk-In Check-In Builder'
                      : 'Advance Reservation & Room Allocation'}
                  </span>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    {editingId
                      ? 'Update Booking & Room Allocation'
                      : normalizedSubTab === 'walkin'
                      ? 'Create Walk-In Booking (Instant Check-In)'
                      : 'Create Advance Booking & Assign Rooms'}
                  </h2>
                </div>

                {/* Advance vs Walk-In Switcher + Personal / Corporate Toggle + 5% GST Invoice Selector */}
                <div className="flex flex-wrap items-center gap-3">
                  {!editingId && (
                    <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                      <button
                        type="button"
                        onClick={() => onSubTabChange('reservations')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          normalizedSubTab === 'reservations'
                            ? 'bg-blue-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Advance Booking
                      </button>
                      <button
                        type="button"
                        onClick={() => onSubTabChange('walkin')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          normalizedSubTab === 'walkin'
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Walk-In Booking
                      </button>
                    </div>
                  )}
                  <div className="flex items-center bg-slate-100 p-1 rounded-xl">
                    {(['Personal', 'Corporate'] as const).map((type) => (
                      <button
                        type="button"
                        key={type}
                        onClick={() => setBookingType(type)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                          bookingType === type
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>

                  <label className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={gstInvoice}
                      onChange={(e) => setGstInvoice(e.target.checked)}
                      className="w-4 h-4 accent-emerald-600 rounded"
                    />
                    <span className="text-xs font-extrabold text-slate-900">
                      GST Invoice ({gstInvoice ? `${configuredRoomGst}%` : '0% No GST'})
                    </span>
                  </label>
                </div>
              </div>

              {/* Stay Dates (with Exact Day Badge) & Open Stay 12:00 PM Toggle */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase text-slate-500">
                        Check-In Date
                      </label>
                      {checkInDayName && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-extrabold">
                          {checkInDayName}
                        </span>
                      )}
                    </div>
                    <input
                      type="date"
                      value={checkInDate}
                      onChange={(e) => {
                        const val = e.target.value;
                        setCheckInDate(val);
                        if (val >= checkOutDate) {
                          const d = new Date(`${val}T00:00:00`);
                          d.setDate(d.getDate() + 1);
                          setCheckOutDate(d.toISOString().slice(0, 10));
                        }
                      }}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                      required
                    />
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold uppercase text-slate-500">
                        Check-Out Date
                      </label>
                      {!isOpenStay && checkOutDayName && (
                        <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-900 text-[10px] font-extrabold">
                          {checkOutDayName}
                        </span>
                      )}
                    </div>
                    {isOpenStay ? (
                      <div className="w-full px-3 py-2 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-amber-900 flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>Open (12 PM Auto)</span>
                      </div>
                    ) : (
                      <input
                        type="date"
                        value={checkOutDate}
                        min={checkInDate}
                        onChange={(e) => setCheckOutDate(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                        required
                      />
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      Stay Duration
                    </label>
                    <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-900">
                      {nights} {nights === 1 ? 'Night' : 'Nights'} {isOpenStay ? '(Open)' : ''}
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                      No. of Guests (Persons)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={numGuests}
                      onChange={(e) => setNumGuests(Math.max(1, Number(e.target.value)))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                    />
                  </div>
                </div>

                {/* Extra Bed / Extra Person Charge Live Control */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-xl bg-amber-50/50 border border-amber-200/80 items-center">
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">
                      Extra Beds / Extra Persons
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      value={extraBeds}
                      onChange={(e) => setExtraBeds(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold uppercase text-amber-900 mb-1">
                      Extra Bed / Person Rate (₹ / Night)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={extraPersonRate}
                      onChange={(e) => setExtraPersonRate(Math.max(0, Number(e.target.value)))}
                      className="w-full px-3 py-1.5 rounded-xl border border-amber-300 bg-white text-xs font-bold text-slate-900"
                    />
                  </div>
                  <div className="text-xs">
                    <div className="text-[10px] font-bold uppercase text-slate-500">
                      Base Occupancy: {totalBaseOccupancy} Guests ({totalRoomsCount} Rm)
                    </div>
                    {extraPaxCount > 0 ? (
                      <div className="font-extrabold text-amber-900 mt-0.5">
                        + {formatCurrency(extraPaxSubtotal)} added ({extraPaxCount} Extra × {formatCurrency(extraPaxRatePerNight)}/N)
                      </div>
                    ) : (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Increase Guests (&gt;{totalBaseOccupancy}) or Extra Beds to auto-add tariff
                      </div>
                    )}
                  </div>
                </div>

                {/* Open Check-Out Date (12:00 PM Every Morning Rule) Checkbox */}
                <label className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={isOpenStay}
                      onChange={(e) => setIsOpenStay(e.target.checked)}
                      className="w-4 h-4 accent-amber-600 rounded"
                    />
                    <div>
                      <span className="text-xs font-extrabold text-slate-900">
                        Open Check-Out Date (Guest Check-In Without Fixed Departure Date)
                      </span>
                      <p className="text-[11px] text-slate-600">
                        Automatically triggers a daily prompt every morning at <strong>12:00 PM</strong>:{' '}
                        <span className="text-emerald-700 font-bold">Continue Stay (+1 Day)</span> or{' '}
                        <span className="text-rose-600 font-bold">Checkout</span>
                      </p>
                    </div>
                  </div>
                  <span
                    style={{ backgroundColor: '#FEF3C7', color: '#78350F', borderColor: '#F59E0B' }}
                    className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold"
                  >
                    12:00 PM Daily Rule
                  </span>
                </label>
              </div>

              {/* Corporate Details if Corporate */}
              {bookingType === 'Corporate' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-indigo-50/60 border border-indigo-200">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-indigo-800 mb-1">
                      Company / Organization Name
                    </label>
                    <input
                      type="text"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      placeholder="e.g. TechVista Solutions Pvt Ltd"
                      className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-semibold"
                    />
                  </div>
                  {gstInvoice && (
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-indigo-800 mb-1">
                        Company GSTIN Number
                      </label>
                      <input
                        type="text"
                        value={companyGst}
                        onChange={(e) => setCompanyGst(e.target.value.toUpperCase())}
                        placeholder="e.g. 08AABCT3518Q1ZV"
                        className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-mono font-semibold uppercase"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Primary Guest Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Mobile Number *
                  </label>
                  <input
                    type="text"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="Enter 10-digit mobile (e.g. 9829011223)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Primary Guest Full Name *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Rahul Sharma / Jay Thakur"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="guest@example.com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    City / Billing Address
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="Jaipur, Rajasthan"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              </div>

              {/* Guest Travel Details: Coming From | Going To | Tour Number */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Coming From
                  </label>
                  <input
                    type="text"
                    value={comingFrom}
                    onChange={(e) => setComingFrom(e.target.value)}
                    placeholder="e.g. Delhi / Origin City"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Going To
                  </label>
                  <input
                    type="text"
                    value={goingTo}
                    onChange={(e) => setGoingTo(e.target.value)}
                    placeholder="e.g. Jaipur / Next City"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                    Tour Number
                  </label>
                  <input
                    type="text"
                    value={tourNo}
                    onChange={(e) => setTourNo(e.target.value.toUpperCase())}
                    placeholder="e.g. TOUR-2026-109"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono font-semibold"
                  />
                </div>
              </div>

              {/* Primary Guest Identity Document (Aadhaar / Passport / Govt ID Upload) */}
              <div className="p-4 rounded-xl bg-[#FAF6EE] border border-[#E2D6BE] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#263449] flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    Primary Guest Identity Document (Aadhaar / Passport / Govt ID)
                  </span>
                  {primaryDocImage && (
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      ID Document Scan Attached
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
                  <div className="sm:col-span-4">
                    <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                      ID Proof Type
                    </label>
                    <CustomizableSelect
                      value={primaryDocType}
                      onChange={(e) =>
                        setPrimaryDocType(e.target.value as GuestPerson['documentType'])
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold"
                    >
                      <option value="Aadhaar Card">Aadhaar Card</option>
                      <option value="Passport">Passport</option>
                      <option value="Pan Card">Pan Card</option>
                      <option value="Driving License">Driving License</option>
                      <option value="Voter Id Card">Voter Id Card</option>
                      <option value="Visa">Visa</option>
                      <option value="Other">Other</option>
                    </CustomizableSelect>
                  </div>

                  <div className="sm:col-span-5">
                    {(() => {
                      const hint = getIdInputHint(primaryDocType);
                      const check = primaryDocNumber.trim()
                        ? validateIdProofNumber(primaryDocType, primaryDocNumber)
                        : { valid: true, error: undefined as string | undefined };
                      return (
                        <>
                          <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">
                            ID / Aadhaar / Passport Number
                          </label>
                          <input
                            type="text"
                            inputMode={hint.inputMode}
                            maxLength={hint.maxLength}
                            value={primaryDocNumber}
                            onChange={(e) =>
                              setPrimaryDocNumber(sanitizeIdNumberInput(primaryDocType, e.target.value))
                            }
                            placeholder={hint.placeholder}
                            className={`w-full px-3 py-2 rounded-xl border bg-white text-xs font-mono font-bold ${
                              !check.valid ? 'border-rose-400 text-rose-800' : 'border-slate-200'
                            }`}
                          />
                          {!check.valid && (
                            <p className="text-[10px] text-rose-600 font-semibold mt-0.5">{check.error}</p>
                          )}
                        </>
                      );
                    })()}
                  </div>

                  <div className="sm:col-span-3 pt-4">
                    <label
                      style={{ backgroundColor: '#FEF3C7', color: '#78350F', borderColor: '#F59E0B' }}
                      className="w-full py-2 px-3 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-950 border border-amber-300 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-xs transition"
                    >
                      <Upload className="w-3.5 h-3.5 text-amber-800 shrink-0" />
                      <span>{primaryDocImage ? 'Change ID Scan' : 'Upload ID Scan'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          void readFileAsCompressedDataUrl(file)
                            .then((dataUrl) => setPrimaryDocImage(dataUrl))
                            .catch(() => {});
                        }}
                      />
                    </label>
                  </div>
                </div>

                {primaryDocImage && (
                  <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white border border-slate-200">
                    <div className="flex items-center gap-3">
                      <img
                        src={primaryDocImage}
                        alt="Primary Guest ID"
                        className="w-24 h-16 object-cover rounded-lg border border-slate-200 shrink-0"
                      />
                      <div className="text-xs">
                        <div className="font-bold text-slate-900">
                          {primaryDocType} {primaryDocNumber ? `— ${primaryDocNumber}` : ''}
                        </div>
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          ✓ Linked to Guest Profile, Check-In GRC & Guest IDs Archive
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setPrimaryDocImage(undefined)}
                      className="text-xs text-rose-600 hover:underline font-bold cursor-pointer px-2"
                    >
                      Remove
                    </button>
                  </div>
                )}
              </div>

              {/* Additional Occupants (Carried forward to Check-In & Police C-Form) */}
        <GuestIdentification model={model} />
            </div>
    </>
  );
}
