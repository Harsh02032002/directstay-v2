import React from 'react';
import type { ScreenModel } from '../types';

export default function GuestRegistrationPrint({ model }: { model: ScreenModel }) {
  const {
    activePrintDocument, checkins, hotelSettings, isSameDayStay, stayHours, computedStayHours, stayNights,
    arrivalTime, departureTime, extraPersonChargesTotal, otherCharges, gstTax,
  } = model;

  return (
    <>
      {activePrintDocument && (() => {
        const livePrintDoc = checkins.find(c => c.id === activePrintDocument.id) || activePrintDocument;
        const docAllocatedServices = livePrintDoc.allocatedServices || [];
        const docExtrasSum = (livePrintDoc.extraCharges || []).reduce((s, e) => s + (Number(e.amount) || 0), 0);
        const docPostCheckInExtrasSum = (livePrintDoc.extraCharges || [])
          .filter(e => !String(e.id || '').startsWith('ALLOC-CHK-') && !String(e.id || '').startsWith('AUX-CHK-'))
          .reduce((s, e) => s + (Number(e.amount) || 0), 0);

        return (
        <div className="hidden print:block" id="pms-print-frame">
          <div className="p-7 bg-white border-2 border-[color:var(--ds-accent,#C49A3A)] text-[color:var(--ds-primary,#17120F)] font-sans text-xs space-y-3.5 rounded-xl max-w-[210mm] mx-auto min-h-[297mm] flex flex-col justify-between shadow-xs">
            <div>
              {/* Top Luxury Gradient Bar */}
              <div className="h-1.5 w-full bg-gradient-to-r from-[color:var(--ds-accent-dark,#8B691E)] via-[color:var(--ds-accent,#C49A3A)] to-[color:var(--ds-accent-light,#E0BD6B)] rounded-full mb-3.5" />

              {/* Header */}
              <div className="flex justify-between items-start border-b-2 border-[color:var(--ds-accent,#C49A3A)]/40 pb-3.5">
                <div className="flex items-start gap-3.5 max-w-[68%]">
                  {hotelSettings.logoUrl ? (
                    <img
                      src={hotelSettings.logoUrl}
                      className="w-16 h-16 object-contain rounded-xl border border-[color:var(--ds-accent,#C49A3A)]/40 bg-white p-1 shadow-2xs shrink-0"
                      alt={hotelSettings.name}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#FBF4E0] to-[#F3E2B3] border-2 border-[color:var(--ds-accent,#C49A3A)] flex flex-col items-center justify-center shrink-0 shadow-2xs">
                      <span className="text-base font-serif font-extrabold text-[color:var(--ds-accent-dark,#8B691E)] leading-none">
                        {(hotelSettings.name || 'Hotel')
                          .split(/\s+/)
                          .filter(Boolean)
                          .slice(0, 2)
                          .map((w: string) => w[0]?.toUpperCase())
                          .join('')}
                      </span>
                      <span className="text-[7px] font-mono uppercase tracking-widest text-[color:var(--ds-accent-dark,#8B691E)] font-bold mt-0.5">
                        HOTEL
                      </span>
                    </div>
                  )}
                  <div className="space-y-0.5">
                    <h1 className="text-2xl font-serif font-bold text-[color:var(--ds-primary,#17120F)] uppercase tracking-wide leading-tight">
                      {hotelSettings.name}
                    </h1>
                    {hotelSettings.address && (
                      <p className="text-[10.5px] leading-tight text-[#554637]">{hotelSettings.address}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[9.5px] font-mono text-[#7A6B5D] pt-0.5">
                      {hotelSettings.gstNumber && (
                        <span className="font-bold text-[color:var(--ds-accent-dark,#8B691E)] bg-[#FAF5EB] px-1.5 py-0.2 rounded border border-[color:var(--ds-accent,#C49A3A)]/40">
                          GSTIN: {hotelSettings.gstNumber}
                        </span>
                      )}
                      {hotelSettings.phoneNumber && <span>Ph: {hotelSettings.phoneNumber}</span>}
                      {hotelSettings.emailAddress && <span>• Email: {hotelSettings.emailAddress}</span>}
                      {hotelSettings.website && <span>• Web: {hotelSettings.website}</span>}
                    </div>
                  </div>
                </div>

                <div className="text-right space-y-1">
                  <div className="border border-[color:var(--ds-accent,#C49A3A)] bg-gradient-to-r from-[#FAF5EB] to-[#F5EBD7] text-[color:var(--ds-accent-dark,#8B691E)] font-serif font-bold px-3 py-1.5 rounded-lg text-center tracking-widest text-[11px] uppercase shadow-2xs">
                    GUEST REGISTRATION CARD
                  </div>
                  <p className="text-[10px] font-mono pt-0.5 text-[color:var(--ds-primary,#17120F)]">
                    <span className="text-[#7A6B5D]">Registration / Booking No.:</span>{' '}
                    <span className="font-bold text-sm text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.id || livePrintDoc.bookingId}</span>
                  </p>
                  <p className="text-[9.5px] font-mono text-[#7A6B5D]">Date: {new Date().toLocaleDateString()}</p>
                  <p className="text-[9.5px] font-mono text-[#7A6B5D]">Desk: {livePrintDoc.checkedInBy || 'Front Desk Executive'}</p>

                </div>
              </div>

              {/* SECTION 1: PRIMARY GUEST DETAILS */}
              <div className="mt-3">
                <div className="bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] px-3 py-1 rounded-t-md font-serif font-bold text-[10px] tracking-wider uppercase flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40">
                  <span>1. Primary Guest Details</span>
                  <span className="text-[8.5px] font-mono text-[#D4AF37]/80 font-normal">Official Identification Record</span>
                </div>
                <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 border border-[#E6DCCF] border-t-0 p-3 bg-[#FDFBF7] rounded-b-md text-xs">
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Full Guest Name</span>
                    <span className="font-bold text-[color:var(--ds-primary,#17120F)] text-xs">{livePrintDoc.guestName}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Mobile Number</span>
                    <span className="font-bold font-mono text-[color:var(--ds-primary,#17120F)] text-xs">{livePrintDoc.mobile}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Email Address</span>
                    <span className="text-xs text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.emailAddress || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Nationality</span>
                    <span className="text-xs text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.nationality || 'Indian'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Permanent Residential Address</span>
                    <span className="text-xs text-[color:var(--ds-primary,#17120F)] leading-tight block">{livePrintDoc.address}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">ID Type Verified</span>
                    <span className="text-xs font-semibold uppercase text-[color:var(--ds-accent-dark,#8B691E)]">{livePrintDoc.idType || 'Aadhaar Card'}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">ID Document Number Reference</span>
                    <span className="font-mono font-bold text-xs text-[color:var(--ds-primary,#17120F)] tracking-wide">{livePrintDoc.idNumber || livePrintDoc.aadhaarNumber || livePrintDoc.passportNumber || livePrintDoc.idProofNumber || 'N/A'}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">D.O.B & Purpose of Visit</span>
                    <span className="text-xs text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.dob || 'N/A'} • {livePrintDoc.purposeOfVisit || 'Leisure'}</span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Coming From → Going To</span>
                    <span className="text-xs text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.comingFrom || '—'} → {livePrintDoc.goingTo || '—'}</span>
                  </div>
                  {(livePrintDoc.arrivalDateInIndia || livePrintDoc.durationOfStayInIndia) && (
                    <div className="col-span-2">
                      <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Arrival in India & Duration of Stay in India</span>
                      <span className="text-xs text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.arrivalDateInIndia || '—'} • {livePrintDoc.durationOfStayInIndia || '—'}</span>
                    </div>
                  )}
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">No. of Persons (M / F / Ch) & Plan</span>
                    <span className="text-xs font-mono font-bold text-[color:var(--ds-primary,#17120F)]">
                      M:{livePrintDoc.maleCount ?? 1} / F:{livePrintDoc.femaleCount ?? 0} / Ch:{livePrintDoc.childCount ?? 0} • Plan: {livePrintDoc.mealPlan || 'EP'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Agent / Voucher Reference</span>
                    <span className="text-xs text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.travelAgentName || 'Direct'}{livePrintDoc.voucherNumber ? ` (Voucher: ${livePrintDoc.voucherNumber})` : ''}</span>
                  </div>
                  {livePrintDoc.companyName && (
                    <div className="col-span-2 border-t border-[#EFE8DE] pt-1 mt-0.5">
                      <span className="block text-[8.5px] font-mono uppercase tracking-wider text-[#8A7A6D] font-semibold">Company / Corporate Entity</span>
                      <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.companyName} {livePrintDoc.gstNumber ? `(GST: ${livePrintDoc.gstNumber})` : ''}</span>
                    </div>
                  )}

                </div>
              </div>

              {/* SECTION 2: ADDITIONAL COMPANION PARTICULARS */}
              <div className="mt-3">
                <div className="bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] px-3 py-1 rounded-t-md font-serif font-bold text-[10px] tracking-wider uppercase flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40">
                  <span>2. Additional Companions on Record</span>
                  <span className="text-[8.5px] font-mono text-[#D4AF37]/80 font-normal">Registered Roommates</span>
                </div>
                <div className="border border-[#E6DCCF] border-t-0 rounded-b-md overflow-hidden">
                  <table className="w-full text-[10px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5EFE6] text-[#4A3B2C] border-b border-[#E6DCCF] font-bold">
                        <th className="p-1 px-2.5 border-r border-[#E6DCCF] text-center w-12">Index</th>
                        <th className="p-1 px-3 border-r border-[#E6DCCF]">Full Companion Name</th>
                        <th className="p-1 px-2.5 border-r border-[#E6DCCF] w-24">ID Type</th>
                        <th className="p-1 px-3 border-r border-[#E6DCCF]">ID Number Reference</th>
                        <th className="p-1 px-2.5">Nationality</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DE]">
                      {livePrintDoc.secondaryGuests && livePrintDoc.secondaryGuests.length > 0 ? (
                        livePrintDoc.secondaryGuests.map((sg, idx) => (
                          <tr key={idx} className="even:bg-[#FAF7F2]">
                            <td className="p-1 px-2.5 border-r border-[#EFE8DE] text-center font-bold text-[color:var(--ds-accent-dark,#8B691E)]">#{idx + 2}</td>
                            <td className="p-1 px-3 border-r border-[#EFE8DE] font-bold text-[color:var(--ds-primary,#17120F)]">{sg.fullName}</td>
                            <td className="p-1 px-2.5 border-r border-[#EFE8DE] uppercase text-[#554637]">{sg.idType || 'Aadhaar'}</td>
                            <td className="p-1 px-3 border-r border-[#EFE8DE] font-mono font-bold text-[color:var(--ds-primary,#17120F)]">{sg.idNumber || 'N/A'}</td>
                            <td className="p-1 px-2.5 text-[#554637]">{sg.nationality}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={5} className="p-2.5 text-center text-[#8A7A6D] italic font-mono uppercase text-[9px] bg-[#FDFBF7]">
                            No supplemental companion roommates registered on this check-in card
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                </div>
              </div>

              {/* SECTION 3: ROOM ALLOCATION & TIMELINES */}
              <div className="mt-3">
                <div className="bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] px-3 py-1 rounded-t-md font-serif font-bold text-[10px] tracking-wider uppercase flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40">
                  <span>3. Suite Allocation & Scheduled Stay Details</span>
                  <span className="text-[8.5px] font-mono text-[#D4AF37]/80 font-normal">Reservation Timelines</span>
                </div>
                <div className="p-3 border border-[#E6DCCF] border-t-0 bg-[#FDFBF7] rounded-b-md space-y-2">
                  <div className="grid grid-cols-5 gap-2 text-center">
                    <div className="bg-white border border-[#EBE3D5] rounded-lg p-2 shadow-2xs">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono tracking-wider">Room Number</strong>
                      <span className="text-sm font-serif font-bold text-[color:var(--ds-accent-dark,#8B691E)]">Rm {livePrintDoc.roomNumber}</span>
                    </div>
                    <div className="bg-white border border-[#EBE3D5] rounded-lg p-2 shadow-2xs">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono tracking-wider">Room Category</strong>
                      <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.bookedRooms?.[0]?.category || 'Standard'}</span>
                    </div>
                    <div className="bg-white border border-[#EBE3D5] rounded-lg p-2 shadow-2xs">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono tracking-wider">Room Charge</strong>
                      <span className="text-xs font-bold font-mono text-[color:var(--ds-accent-dark,#8B691E)]">₹{(livePrintDoc.roomRate || livePrintDoc.rate || livePrintDoc.tariff || 0).toLocaleString('en-IN')}/N</span>
                    </div>
                    <div className="bg-white border border-[#EBE3D5] rounded-lg p-2 shadow-2xs">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono tracking-wider">Total Occupants</strong>
                      <span className="text-xs font-bold font-mono text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.numGuests} registered</span>
                    </div>
                    <div className="bg-white border border-[#EBE3D5] rounded-lg p-2 shadow-2xs">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono tracking-wider">{isSameDayStay ? 'Stay Duration' : 'Nights Count'}</strong>
                      <span className="text-xs font-bold font-mono text-[color:var(--ds-accent-dark,#8B691E)]">{isSameDayStay ? `${stayHours || computedStayHours || 3} Hours (Day-Use)` : `${stayNights} Night(s)`}</span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#EFE8DE]">
                    <div className="bg-white/80 border border-[#EBE3D5] rounded-md p-2">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono">Arrival Date / Check-In Time</strong>
                      <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.checkInDate} • {arrivalTime}</span>
                    </div>
                    <div className="bg-white/80 border border-[#EBE3D5] rounded-md p-2">
                      <strong className="block text-[8px] text-[#8A7A6D] uppercase font-mono">Departure Date / Check-Out Time</strong>
                      <span className="text-xs font-bold text-[color:var(--ds-primary,#17120F)]">{livePrintDoc.checkOutDate} • {departureTime}</span>
                    </div>
                  </div>

                </div>
              </div>

              {/* SECTION 3B: ALLOCATED ROOM SERVICES */}
              <div className="mt-3">
                <div className="bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] px-3 py-1 rounded-t-md font-serif font-bold text-[10px] tracking-wider uppercase flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40">
                  <span>3B. Allocated Room Services (Guest Slip)</span>
                  <span className="text-[8.5px] font-mono text-[#D4AF37]/80 font-normal">Auxiliary Folio Amenities</span>
                </div>
                <div className="border border-[#E6DCCF] border-t-0 rounded-b-md overflow-hidden">
                  <table className="w-full text-[10px] text-left border-collapse">
                    <thead>
                      <tr className="bg-[#F5EFE6] text-[#4A3B2C] border-b border-[#E6DCCF] font-bold">
                        <th className="p-1 px-3 border-r border-[#E6DCCF]">Service Name</th>
                        <th className="p-1 px-3 border-r border-[#E6DCCF]">Configured Price</th>
                        <th className="p-1 px-3 border-r border-[#E6DCCF]">Billing Status</th>
                        <th className="p-1 px-3 text-right">Charged to Guest</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE8DE]">
                      {docAllocatedServices.length > 0 ? (
                        docAllocatedServices.map(srv => (
                          <tr key={srv.id} className="even:bg-[#FAF7F2]">
                            <td className="p-1 px-3 border-r border-[#EFE8DE] font-bold text-[color:var(--ds-primary,#17120F)]">{srv.serviceName}</td>
                            <td className="p-1 px-3 border-r border-[#EFE8DE] font-mono text-[#554637]">₹{Number(srv.configuredAmount || 0).toLocaleString()}</td>
                            <td className="p-1 px-3 border-r border-[#EFE8DE]">
                              <span className={`px-2 py-0.5 rounded text-[8.5px] font-bold uppercase ${srv.isChargeable ? 'bg-amber-100 text-amber-900' : 'bg-emerald-100 text-emerald-900'}`}>
                                {srv.isChargeable ? 'Chargeable' : 'Complimentary'}
                              </span>
                            </td>
                            <td className="p-1 px-3 text-right font-mono font-bold text-[color:var(--ds-primary,#17120F)]">
                              {srv.isChargeable ? `₹${Number(srv.chargedAmount || 0).toLocaleString()}` : '₹0 (Complimentary)'}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="p-2 text-center text-[#8A7A6D] italic font-mono uppercase text-[9px] bg-[#FDFBF7]">
                            No additional room services allocated on this slip
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                </div>
              </div>

              {/* SECTION 4: FINANCIAL TARIFF SUMMARY */}
              <div className="mt-3">
                <div className="bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] px-3 py-1 rounded-t-md font-serif font-bold text-[10px] tracking-wider uppercase flex items-center justify-between border-b border-[color:var(--ds-accent,#C49A3A)]/40">
                  <span>4. Financial Tariff Summary (GST Compliant)</span>
                  <span className="text-[8.5px] font-mono text-[#D4AF37]/80 font-normal">Statutory Hotel Billing</span>
                </div>
                <div className="border border-[#E6DCCF] border-t-0 rounded-b-md overflow-hidden">
                  <table className="w-full text-[10px] text-left border-collapse font-mono">
                    <tbody className="divide-y divide-[#EFE8DE]">
                      <tr className="bg-[#FDFBF7]">
                        <td className="p-1.5 px-3 border-r border-[#EFE8DE] w-1/2 text-[#554637]">Room Tariff Rate (Per Night):</td>
                        <td className="p-1.5 px-3 text-right font-semibold text-[color:var(--ds-primary,#17120F)]">₹{Number(livePrintDoc.roomRate || 0).toLocaleString()} / Night</td>
                      </tr>
                      <tr className="bg-white">
                        <td className="p-1.5 px-3 border-r border-[#EFE8DE] text-[#554637]">Accommodations Total ({stayNights} Night{stayNights > 1 ? 's' : ''}):</td>
                        <td className="p-1.5 px-3 text-right font-semibold text-[color:var(--ds-primary,#17120F)]">₹{Number((livePrintDoc.roomRate || 0) * stayNights).toLocaleString()}</td>
                      </tr>
                      {extraPersonChargesTotal > 0 && (
                        <tr className="bg-[#FDFBF7]">
                          <td className="p-1.5 px-3 border-r border-[#EFE8DE] text-[#554637]">Extra Guest Charge Total:</td>
                          <td className="p-1.5 px-3 text-right font-semibold text-[color:var(--ds-primary,#17120F)]">+ ₹{extraPersonChargesTotal.toLocaleString()}</td>
                        </tr>
                      )}
                      {(docExtrasSum > 0 || otherCharges > 0) && (
                        <tr className="bg-white">
                          <td className="p-1.5 px-3 border-r border-[#EFE8DE] text-[#554637]">Auxiliary Services & Extra Charges:</td>
                          <td className="p-1.5 px-3 text-right font-semibold text-[color:var(--ds-primary,#17120F)]">+ ₹{(docExtrasSum || otherCharges).toLocaleString()}</td>
                        </tr>
                      )}
                      <tr className="bg-[#FDFBF7]">
                        <td className="p-1.5 px-3 border-r border-[#EFE8DE] text-[#554637]">GST Amount:</td>
                        <td className="p-1.5 px-3 text-right font-semibold text-[color:var(--ds-primary,#17120F)]">+ ₹{Number(gstTax || 0).toLocaleString()}</td>
                      </tr>
                      <tr className="bg-[color:var(--ds-primary,#17120F)] text-[#E5C378] font-bold">
                        <td className="p-1.5 px-3 border-r border-[#2A201A] text-xs font-serif uppercase tracking-wider">GRAND TOTAL LIABILITY AMOUNT:</td>
                        <td className="p-1.5 px-3 text-right text-xs">₹{Number((livePrintDoc.totalAmount || 0) + docPostCheckInExtrasSum).toLocaleString()}</td>
                      </tr>
                      <tr className="bg-emerald-50 text-emerald-900 font-bold">
                        <td className="p-1.5 px-3 border-r border-emerald-100">Pre-Advance / Check-In Amount Paid:</td>
                        <td className="p-1.5 px-3 text-right text-emerald-700">- ₹{Number((livePrintDoc.advanceAmount || 0) + (livePrintDoc.cashAmountPaid || 0) + (livePrintDoc.onlineAmountPaid || 0)).toLocaleString()}</td>
                      </tr>
                      <tr className={`${livePrintDoc.pendingAmount > 0 ? 'bg-amber-50 text-amber-950' : 'bg-emerald-50/60 text-emerald-950'} font-bold`}>
                        <td className="p-2 px-3 border-r border-amber-200 text-xs font-serif uppercase tracking-wider">OUTSTANDING BALANCE DUE AT DESK:</td>
                        <td className={`p-2 px-3 text-right text-sm font-bold ${livePrintDoc.pendingAmount > 0 ? 'text-[color:var(--ds-accent-dark,#8B691E)]' : 'text-emerald-700'}`}>
                          ₹{Number(livePrintDoc.pendingAmount || 0).toLocaleString()}
                        </td>
                      </tr>
                    </tbody>
                  </table>

                </div>
              </div>

              {/* POLICIES / UNDERTAKING */}
              <div className="mt-3 p-2.5 border-l-4 border-[color:var(--ds-accent,#C49A3A)] bg-[#FAF6F0] rounded-r-md text-[8.5px] text-[#554637] leading-relaxed border border-[#E6DCCF]">
                <strong className="text-[color:var(--ds-primary,#17120F)]">GUEST UNDERTAKING & PRIVACY DECLARATION:</strong> I state that the personal details submitted above are true and complete under Indian Police verification guidelines. I assume 100% financial liability for all items consumed, room physical damages, phone line expenses, or other fees incurred during my stay. I pledge to leave standard room keys at the boutique reception desk during check-out.
              </div>
            </div>

            {/* SECTION 5: SIGNATURES */}
            <div className="mt-3 pt-2 border-t border-[#E6DCCF]">
              <div className="flex justify-between items-end text-[10px] text-[color:var(--ds-primary,#17120F)] font-mono">
                <div className="w-[44%] text-center leading-tight">
                  {livePrintDoc.guestSignatureData ? (
                    <img
                      src={livePrintDoc.guestSignatureData}
                      alt="Guest Signature"
                      className="max-h-14 max-w-[170px] object-contain mx-auto mb-1"
                    />
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t-2 border-dashed border-[color:var(--ds-accent,#C49A3A)] pt-1.5">
                    <strong className="font-serif text-[color:var(--ds-primary,#17120F)] text-xs block">Primary Guest Signature</strong>
                    <span className="text-[8px] text-[#7A6B5D]">({livePrintDoc.checkInTimestamp || `Date: ${livePrintDoc.checkInDate}`})</span>
                  </div>
                </div>
                <div className="text-center pb-1">
                  <div className="w-14 h-14 rounded-full border border-dashed border-[color:var(--ds-accent,#C49A3A)]/40 flex items-center justify-center text-[7px] text-[#8A7A6D] uppercase text-center p-1 mx-auto">
                    Hotel Seal
                  </div>
                </div>
                <div className="w-[42%] text-center leading-tight">
                  {livePrintDoc.receptionistSignatureData ? (
                    <img
                      src={livePrintDoc.receptionistSignatureData}
                      alt="Receptionist Signature"
                      className="max-h-14 max-w-[170px] object-contain mx-auto mb-1"
                    />
                  ) : (
                    <div className="h-10" />
                  )}
                  <div className="border-t-2 border-dashed border-[color:var(--ds-accent,#C49A3A)] pt-1.5">
                    <strong className="font-serif text-[color:var(--ds-primary,#17120F)] text-xs block">Desk Officer Signature</strong>
                    <span className="text-[8px] text-[#7A6B5D]">(Checked-In By: {livePrintDoc.checkedInBy || 'Desk Executive'})</span>
                  </div>

                </div>
              </div>
            </div>
          </div>
        </div>
        );
      })()}
    </>
  );
}
