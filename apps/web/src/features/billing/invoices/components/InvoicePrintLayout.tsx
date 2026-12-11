import React from 'react';
import { resolveConsistentInvoiceTotals, resolveInvoiceSnapshotSchedule } from '@directstay/shared/billing/stayBilling';
import type { ScreenModel } from '../types';

export default function InvoicePrintLayout({ model }: { model: ScreenModel }) {
  const {
    selectedInvoice, hotelSettings, configuredDefaultGst, checkins, bookings, calcNightsCount,
  } = model;

  return (
    <>
      {selectedInvoice && (
        <div id="hotel-invoice-printable-tag" className="print-only hidden p-6 bg-white text-[#263449] shrink-0 font-sans border border-[#DCE3EC] rounded-xl">
          <div className="h-1.5 w-full bg-gradient-to-r from-[color:var(--ds-accent,#C49A3A)] via-[color:var(--ds-accent-light,#E0BD6B)] to-[color:var(--ds-accent,#C49A3A)] mb-5" />
          <div className="flex justify-between items-start border-b-2 border-[color:var(--ds-accent,#C49A3A)]/40 pb-5 mb-5">
            <div className="flex items-start gap-3.5">
              {hotelSettings?.logoUrl ? (
                <img
                  src={hotelSettings.logoUrl}
                  alt={hotelSettings?.name || 'Hotel Logo'}
                  className="w-16 h-16 object-contain rounded-xl border border-[color:var(--ds-accent,#C49A3A)]/40 bg-white p-1 shadow-2xs shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#FBF4E0] to-[#F3E2B3] border-2 border-[color:var(--ds-accent,#C49A3A)] flex flex-col items-center justify-center shrink-0 shadow-2xs">
                  <span className="text-base font-serif font-extrabold text-[color:var(--ds-accent-dark,#8B691E)] leading-none">
                    {(hotelSettings?.name || 'Hotel')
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
              <div>
                <h1 className="text-2xl font-sans text-black font-extrabold tracking-tight">
                  {hotelSettings?.name || 'Hotel Grant Heights'}
                </h1>
                {hotelSettings?.address && String(hotelSettings.address).trim() !== '0' && (
                  <p className="text-xs text-[#222] mt-0.5">{hotelSettings.address}</p>
                )}
                <p className="text-[11px] text-[#222] font-mono mt-0.5">
                  Phone: {hotelSettings?.phoneNumber || 'N/A'} {hotelSettings?.emailAddress ? `| Email: ${hotelSettings.emailAddress}` : ''}
                  {!selectedInvoice.isWithoutGst && (selectedInvoice.gst || 0) > 0 && hotelSettings?.gstNumber ? ` | GSTIN: ${hotelSettings.gstNumber}` : ''}
                </p>
              </div>
            </div>
            {(() => {
              const selTotals = resolveConsistentInvoiceTotals(selectedInvoice, configuredDefaultGst);
              return (
                <div className="text-right">
                  <p className={`text-sm font-extrabold uppercase tracking-wider mb-1 ${selTotals.isCreditNote || selTotals.isSuperseded ? 'text-rose-700' : 'text-black'}`}>
                    {selTotals.isCreditNote ? 'CREDIT NOTE / CHECKOUT REVERSAL' : 'BOOKING CONFIRMATION & INVOICE'}
                  </p>
                  <p className="text-xs text-[#222] font-semibold">
                    Conf #: <span className="font-mono">{selectedInvoice.grcNumber || selectedInvoice.bookingId || selectedInvoice.invoiceNumber}</span> | Date: {selectedInvoice.dateCreated}
                  </p>
                  <p className={`text-xs font-bold mt-0.5 ${selTotals.isCreditNote || selTotals.isSuperseded ? 'text-rose-700' : 'text-black'}`}>
                    Status:{' '}
                    <span className="uppercase">
                      {selTotals.isCreditNote
                        ? 'CREDIT NOTE — REVERSAL ISSUED'
                        : selTotals.isSuperseded
                        ? `SUPERSEDED (REVERSED${(selectedInvoice as any).supersededByInvoiceNumber ? ` BY ${(selectedInvoice as any).supersededByInvoiceNumber}` : ''})`
                        : selTotals.balance <= 0 && selTotals.grandTotal > 0
                        ? 'CONFIRMED (PAID)'
                        : 'CONFIRMED'}
                    </span>
                  </p>
                </div>
              );
            })()}
          </div>
          <div className="border-b-2 border-black my-3"></div>
          {(selectedInvoice.isSuperseded || selectedInvoice.invoiceStatus === 'Superseded') && !(selectedInvoice as any).isCreditNote && (
            <div className="mb-3 px-3 py-2 rounded-lg bg-rose-50 border-2 border-rose-400 text-rose-800 text-xs font-extrabold">
              SUPERSEDED — REVERSED
              {(selectedInvoice as any).supersededByInvoiceNumber
                ? ` BY ${(selectedInvoice as any).supersededByInvoiceNumber}`
                : ''}{' '}
              | Historical audit record only. Excluded from active revenue &amp; daily collection.
            </div>
          )}

          <div className="space-y-4 text-xs font-sans">
            {(() => {
              const checkinRecord = checkins.find(c => c.id === selectedInvoice.bookingId);
              const bookingRecord = bookings.find(b => b.id === selectedInvoice.bookingId);
              const compName = selectedInvoice.companyName || checkinRecord?.companyName || bookingRecord?.companyName;
              const custGst = selectedInvoice.gstNumber || checkinRecord?.gstNumber || bookingRecord?.gstNumber;
              const custAddr = selectedInvoice.guestAddress || checkinRecord?.address || bookingRecord?.address;
              const custNat = selectedInvoice.nationality || checkinRecord?.nationality || bookingRecord?.nationality || 'Indian';
              const vchNo = selectedInvoice.voucherNumber || checkinRecord?.voucherNumber || bookingRecord?.voucherNumber;
              const snapSchedule = resolveInvoiceSnapshotSchedule({
                invoice: selectedInvoice,
                checkin: checkinRecord,
                booking: bookingRecord,
              });
              const arrTime = snapSchedule.checkInTime || (!snapSchedule.isHistoricalSnapshot ? '12:00 PM' : '');
              const depTime = snapSchedule.checkOutTime || (!snapSchedule.isHistoricalSnapshot ? '11:00 AM' : '');
              return (
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-0.5">
                    <p className="font-extrabold text-black uppercase text-xs tracking-wider mb-2">GUEST INFORMATION</p>
                    <p className="text-sm font-sans font-bold text-slate-900">{compName || selectedInvoice.guestName}</p>
                    <p><strong>Name:</strong> {selectedInvoice.guestName}</p>
                    <p><strong>Phone:</strong> {selectedInvoice.guestMobile || checkinRecord?.mobile || (bookingRecord as any)?.mobile || '—'}</p>
                    <p><strong>Email:</strong> {selectedInvoice.guestEmail || checkinRecord?.emailAddress || (bookingRecord as any)?.guestEmail || '—'}</p>
                    {custAddr && <p><strong>Location:</strong> {custAddr}</p>}
                    {compName && <p className="font-semibold text-slate-700">Company Name: {compName}</p>}
                    {!selectedInvoice.isWithoutGst && (selectedInvoice.gst || 0) > 0 && custGst && (
                      <p className="font-mono font-semibold text-slate-700">Customer GSTIN: {custGst}</p>
                    )}
                  </div>
                  <div className="text-right space-y-0.5">
                    <p className="font-extrabold text-black uppercase text-xs tracking-wider mb-2">STAY DETAILS</p>
                    <p>Check-In: <strong>{snapSchedule.checkInDate || selectedInvoice.checkInDate}{arrTime ? ` (${arrTime})` : ''}</strong></p>
                    <p>Check-Out: <strong>{snapSchedule.checkOutDate || 'Open Stay'}{depTime ? ` (${depTime})` : ''}</strong></p>
                    {(() => {
                      const durInfo = snapSchedule.durationInfo;
                      return (
                        <p>
                          Duration: <strong>{durInfo.durationLabel}</strong>
                        </p>
                      );
                    })()}
                    <p>Occupants: <strong>{Number(checkinRecord?.adults || bookingRecord?.adults || 1)} Adult(s), {Number(checkinRecord?.children || bookingRecord?.children || 0)} Child(ren)</strong></p>
                    <p>Booking Source: <strong>{selectedInvoice.bookingSource || checkinRecord?.bookingSource || 'Walkin'}</strong></p>
                    <p>Room No: <strong>{selectedInvoice.roomNumber}</strong></p>
                  </div>
                </div>
              );
            })()}

            <table className="w-full text-xs text-left border divide-y mt-6">
              <thead className="bg-slate-50 font-bold">
                <tr>
                  <th className="p-3">Bill Particulars / Charge Description</th>
                  <th className="p-3 text-right">Amount (₹)</th>
                </tr>
              </thead>
              <tbody className="divide-y text-slate-700">
                <tr>
                  <td className="p-3">
                    1. Room Rent / Tariff — Room {selectedInvoice.roomNumber} ({calcNightsCount(selectedInvoice.checkInDate, selectedInvoice.checkOutDate)} Night(s))
                    {selectedInvoice.isGroupCheckIn && selectedInvoice.groupBookingId && (
                      <span className="block text-[10px] text-slate-500 font-mono mt-0.5">
                        Group Booking Ref: {selectedInvoice.groupBookingId} ({selectedInvoice.bookedRooms?.length || 1} Rooms)
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-right">₹{Number(selectedInvoice.roomCharges || 0).toLocaleString()}</td>
                </tr>
                {selectedInvoice.extraBedCharges && selectedInvoice.extraBedCharges > 0 ? (
                  <tr>
                    <td className="p-3">
                      2. Extra Bed / Mattress Charges ({selectedInvoice.extraBedCount || 1} Bed(s) @ ₹{selectedInvoice.extraBedRate || 500}/night × {calcNightsCount(selectedInvoice.checkInDate, selectedInvoice.checkOutDate)} Night(s))
                    </td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.extraBedCharges || 0).toLocaleString()}</td>
                  </tr>
                ) : null}
                {Number(selectedInvoice.extraPersonCharges || 0) > 0 ? (
                  <tr>
                    <td className="p-3">Extra Person / Extra Guest Charges</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.extraPersonCharges || 0).toLocaleString()}</td>
                  </tr>
                ) : null}                {Number(selectedInvoice.foodCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">3. Food / Restaurant / POS Room Orders</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.foodCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                {Number(selectedInvoice.waterCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">4. Water Bottles / Beverage Charges</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.waterCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                {Number(selectedInvoice.laundryCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">5. Laundry & Linen Services Charges</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.laundryCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                {Number(selectedInvoice.serviceCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">6. Guest Service Charges</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.serviceCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                {Number(selectedInvoice.earlyCheckInCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">7. Early Check-In Surcharge</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.earlyCheckInCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                {Number(selectedInvoice.fineCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">8. Room Damage / Penalty / Fine Charges</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.fineCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                {Number(selectedInvoice.otherCharges || 0) > 0 && (
                  <tr>
                    <td className="p-3">9. Extra Guest Services / Ancillary Charges</td>
                    <td className="p-3 text-right">₹{Number(selectedInvoice.otherCharges || 0).toLocaleString()}</td>
                  </tr>
                )}
                <tr className="font-semibold bg-slate-50/50">
                  <td className="p-3 text-left">Subtotal (Before Discount & GST)</td>
                  <td className="p-3 text-right font-mono font-bold">₹{Number(selectedInvoice.subtotal || 0).toLocaleString()}</td>
                </tr>
                {selectedInvoice.discount > 0 && (
                  <tr className="text-emerald-700 font-medium">
                    <td className="p-3 text-left">Less: Discount (-)</td>
                    <td className="p-3 text-right font-mono font-semibold">-₹{Number(selectedInvoice.discount || 0).toLocaleString()}</td>
                  </tr>
                )}
                {(() => {
                  const selTotals = resolveConsistentInvoiceTotals(selectedInvoice, configuredDefaultGst);
                  const slab = selTotals.headlineGstRate || configuredDefaultGst;
                  const cgstRate = (slab / 2).toFixed(1).replace(/\.0$/, '');
                  const sgstRate = (slab / 2).toFixed(1).replace(/\.0$/, '');
                  return (
                    <>
                      {Math.abs(selTotals.totalTax) > 0 && (
                        <>
                          <tr>
                            <td className="p-3 text-left text-slate-600 font-mono">Add: CGST ({cgstRate}%)</td>
                            <td className="p-3 text-right text-slate-700 font-mono font-semibold">₹{selTotals.cgst.toLocaleString('en-IN')}</td>
                          </tr>
                          <tr>
                            <td className="p-3 text-left text-slate-600 font-mono">Add: SGST ({sgstRate}%)</td>
                            <td className="p-3 text-right text-slate-700 font-mono font-semibold">₹{selTotals.sgst.toLocaleString('en-IN')}</td>
                          </tr>
                          <tr className="bg-amber-50/40 font-semibold">
                            <td className="p-3 text-left text-[color:var(--ds-accent-dark,#8B691E)] font-mono">Total GST ({slab}% = CGST + SGST)</td>
                            <td className="p-3 text-right text-[color:var(--ds-accent-dark,#8B691E)] font-mono font-bold">₹{selTotals.totalTax.toLocaleString('en-IN')}</td>
                          </tr>
                        </>
                      )}
                      <tr className="font-bold text-slate-900 bg-slate-100 text-sm">
                        <td className="p-3 text-left uppercase tracking-wider">
                          {selTotals.isCreditNote ? 'TOTAL CREDIT NOTE REVERSAL (₹)' : 'GRAND TOTAL BILL (₹)'}
                        </td>
                        <td className="p-3 text-right font-mono font-bold text-base">₹{selTotals.grandTotal.toLocaleString('en-IN')}</td>
                      </tr>
                      <tr className="text-emerald-700 font-semibold">
                        <td className="p-3 text-left">
                          {selTotals.isCreditNote ? 'New Payment Collected' : 'Less: Advance / Amount Paid'}
                        </td>
                        <td className="p-3 text-right font-mono font-bold">
                          {selTotals.isCreditNote ? '₹0' : `-₹${selTotals.receipts.toLocaleString('en-IN')}`}
                        </td>
                      </tr>
                      {selTotals.refundDue > 0 && (
                        <tr className="text-amber-800 bg-amber-50 font-bold">
                          <td className="p-3 text-left uppercase font-mono">Refund Due / Payable to Guest</td>
                          <td className="p-3 text-right font-mono font-bold">₹{selTotals.refundDue.toLocaleString('en-IN')}</td>
                        </tr>
                      )}
                      <tr className="font-bold text-slate-900 bg-amber-50/70 text-xs">
                        <td className="p-3 text-left uppercase font-mono">NET BALANCE DUE (₹)</td>
                        <td className="p-3 text-right font-mono font-bold">
                          {selTotals.isCreditNote
                            ? '₹0 (REVERSAL ISSUED)'
                            : selTotals.balance <= 0
                            ? '₹0 (PAID IN FULL)'
                            : `₹${selTotals.balance.toLocaleString('en-IN')} DUE`}
                        </td>
                      </tr>
                    </>
                  );
                })()}
              </tbody>
            </table>

            <div className="pt-12 text-[9px] text-slate-500 space-y-4">
              <p className="leading-relaxed border-t pt-2">
                {(selectedInvoice.gst || 0) > 0 ? (
                  <>
                    <strong>GST DECLARATION:</strong> Tax value declared corresponds to standard lodging provisioning regulations in the hotel trade. Balance due covers all items registered during room occupation.
                  </>
                ) : (
                  <>
                    <strong>ROOM BILL DECLARATION:</strong> Official hotel stay room bill issued without GST tax component. Balance due covers all items registered during room occupation.
                  </>
                )}
              </p>
              <div className="flex justify-between items-center pt-8">
                <span className="text-[10px] text-emerald-600 font-bold uppercase font-mono border border-emerald-300 bg-emerald-50 px-2 py-0.5 rounded">
                  Status: {selectedInvoice.isPaid ? 'PAID IN FULL' : 'UNPAID / BALANCE DUE'}
                </span>
                <span className="border-t w-52 text-center pt-1 text-slate-500">Authorized Signatory</span>
              </div>
              <div className="bg-[#ECECEC] p-3 rounded text-left my-4">
                <p className="text-xs font-extrabold uppercase text-black tracking-wider mb-1">HOTEL POLICY</p>
                <p className="text-xs text-[#222]">Non-Refundable. If you lose any personal items, the hotel will not be responsible.</p>
              </div>
              <div className="text-center font-bold italic text-sm text-black pt-2 pb-1">
                Thank you for choosing {hotelSettings?.name || 'Hotel Grant Heights'}!
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
