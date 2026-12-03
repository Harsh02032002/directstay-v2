import React from 'react';
import { HybridSplitPaymentBox, createInitialHybridRows } from '../.././HybridSplitPaymentBox';
import { BillCharge, calculateBill } from '@directstay/shared/billing/billCalculator';
import { Receipt, X } from 'lucide-react';
import type { ScreenModel } from '../types';

export default function CreateInvoice({ model }: { model: ScreenModel }) {
  const {
    isBookingInvoiceModalOpen, isSeparateInvoiceMode, separateParentInvoice, setIsBookingInvoiceModalOpen,
    setIsSeparateInvoiceMode, setSeparateParentInvoice, handleCreateBookingInvoice,
    selectedBookingForNewInvId, invoices, newInvGstRate, handleSelectBookingForInvoice, checkins,
    bookings, newInvGuestName, setNewInvGuestName, newInvMobile, setNewInvMobile, newInvRoomNumber,
    setNewInvRoomNumber, newInvCheckInDate, setNewInvCheckInDate, newInvCheckOutDate,
    setNewInvCheckOutDate, newInvRoomCharges, setNewInvRoomCharges, calcNightsCount,
    newInvExtraPersonCharges, setNewInvExtraPersonCharges, newInvHasExtraBed, setNewInvHasExtraBed,
    newInvExtraBedCount, newInvExtraBedRate, setNewInvExtraBedCount, setNewInvExtraBedRate,
    setNewInvGstRate, configuredDefaultGst, newInvAdvancePaid, setNewInvAdvancePaid, newInvType,
    setNewInvType, newInvDiscount, setNewInvDiscount, newInvPaymentMethod, setNewInvHybridRows,
    setNewInvPaymentMethod, newInvHybridRows, billSettings,
  } = model;

  return (
    <>
      {isBookingInvoiceModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-luxury-gold-500/30 shadow-2xl max-w-2xl w-full overflow-hidden no-print flex flex-col max-h-[92vh] animate-fadeIn">
            {/* Header */}
            <div className="bg-luxury-brown-950 text-white p-5 flex justify-between items-center border-b border-luxury-gold-500/20">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-luxury-gold-500/20 text-luxury-gold-400 rounded-lg border border-luxury-gold-500/30">
                  <Receipt className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-serif font-bold text-white tracking-wide">
                    {isSeparateInvoiceMode ? 'Generate Separate Invoice' : 'Generate Invoice for Booking'}
                  </h3>
                  <p className="text-[10px] text-luxury-brown-300 uppercase tracking-widest font-mono">
                    {isSeparateInvoiceMode
                      ? `Creates a brand-new separate invoice without modifying ${separateParentInvoice?.invoiceNumber || 'existing invoice'}`
                      : 'Issue legal With GST or No GST invoice for any reservation or guest stay'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => {
                  setIsBookingInvoiceModalOpen(false);
                  setIsSeparateInvoiceMode(false);
                  setSeparateParentInvoice(null);
                }}
                className="text-luxury-brown-300 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateBookingInvoice} className="p-6 overflow-y-auto space-y-5 flex-1 text-xs text-luxury-brown-900">
              {/* Separate Invoice Notice when an invoice already exists */}
              {(() => {
                const existingForSel =
                  separateParentInvoice ||
                  (selectedBookingForNewInvId
                    ? invoices.find(
                        i =>
                          !i.isSeparateInvoice &&
                          (i.bookingId === selectedBookingForNewInvId || i.checkInId === selectedBookingForNewInvId)
                      )
                    : undefined);
                if (!isSeparateInvoiceMode && !existingForSel) return null;
                return (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-1">
                    <div className="font-bold flex items-center gap-1.5">
                      <span>🔒 Separate Invoice Mode Active</span>
                      {existingForSel && (
                        <span className="font-mono text-[11px] bg-white px-2 py-0.5 rounded border border-amber-300">
                          Existing: {existingForSel.invoiceNumber} ({(existingForSel.gst || 0) > 0 ? 'With GST' : 'No GST'})
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-amber-900">
                      Submitting this form will generate a <strong>new sequential invoice</strong> ({newInvGstRate > 0 ? `With GST ${newInvGstRate}%` : 'Bill of Supply (0% GST)'}) and supersede the previous overlapping invoice ({existingForSel?.invoiceNumber}), preventing duplicate billing and phantom refunds in PMS accounts.
                    </p>
                  </div>
                );
              })()}

              {/* Select Existing Booking or Active Stay */}
              <div className="bg-luxury-beige-50/70 p-4 rounded-xl border border-luxury-brown-200/80 space-y-2">
                <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">
                  Select Checked-In Guest or Advance Booking *
                </label>
                <select
                  value={selectedBookingForNewInvId}
                  onChange={(e) => handleSelectBookingForInvoice(e.target.value)}
                  className="w-full px-3 py-2 border border-luxury-brown-200 bg-white rounded-lg text-xs font-semibold text-luxury-brown-950 focus:border-luxury-gold-500 focus:outline-none"
                >
                  <option value="">
                    -- Select Checked-In Guest ({checkins.filter(c => !c.checkedOutDateTime).length}) or Booking ({bookings.length}) --
                  </option>
                  {checkins.filter(c => !c.checkedOutDateTime).length > 0 && (
                    <optgroup label="Active Checked-In Guests (In-House / Walk-In)">
                      {checkins
                        .filter(c => !c.checkedOutDateTime)
                        .map(c => (
                          <option key={c.id} value={c.id}>
                            [IN-HOUSE] Room {c.roomNumber} • {c.guestName} ({c.checkInDate} to {c.checkOutDate}) • ₹{c.roomRate || 2000}/night
                          </option>
                        ))}
                    </optgroup>
                  )}
                  {bookings.length > 0 && (
                    <optgroup label="Advance Reservations / Bookings">
                      {bookings.map(b => (
                        <option key={b.id} value={b.id}>
                          [BOOKING] {b.id} • {b.guestName} (Room {b.roomNumber || 'TBD'}) • {b.checkInDate} to {b.checkOutDate} • ₹{b.bookingAmount || b.advanceAmount || 2000}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                <span className="text-[10px] text-luxury-brown-400 font-mono block">
                  Selecting any checked-in guest or booking automatically fills guest name, room, dates, room rent, extra bed, and advance paid.
                </span>
              </div>

              {/* Guest & Contact Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Guest Full Name *</label>
                  <input
                    type="text"
                    required
                    value={newInvGuestName}
                    onChange={(e) => setNewInvGuestName(e.target.value)}
                    placeholder="e.g. Aditi Sharma"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Mobile Number</label>
                  <input
                    type="tel"
                    value={newInvMobile}
                    onChange={(e) => setNewInvMobile(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Room & Dates */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Assigned Room</label>
                  <input
                    type="text"
                    value={newInvRoomNumber}
                    onChange={(e) => setNewInvRoomNumber(e.target.value)}
                    placeholder="e.g. 101"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Check-In Date</label>
                  <input
                    type="date"
                    required
                    value={newInvCheckInDate}
                    onChange={(e) => setNewInvCheckInDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Check-Out Date</label>
                  <input
                    type="date"
                    required
                    value={newInvCheckOutDate}
                    onChange={(e) => setNewInvCheckOutDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Financial Tariffs & Extra Bed Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Total Room Tariff (₹) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={newInvRoomCharges}
                    onChange={(e) => setNewInvRoomCharges(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                  <span className="text-[10px] text-luxury-brown-400 font-mono">
                    Nights count: {calcNightsCount(newInvCheckInDate, newInvCheckOutDate)} night(s)
                  </span>
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold pt-2">Extra Person / Guest Charges (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newInvExtraPersonCharges}
                    onChange={(e) => setNewInvExtraPersonCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-900 focus:border-luxury-gold-500 focus:outline-none"
                  />
                </div>

                {/* Extra Bed Section */}
                <div className="bg-luxury-beige-50/80 p-3 rounded-xl border border-luxury-brown-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="text-[11px] font-mono font-bold uppercase text-luxury-brown-700 flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={newInvHasExtraBed}
                        onChange={(e) => setNewInvHasExtraBed(e.target.checked)}
                        className="rounded text-luxury-gold-600 focus:ring-luxury-gold-500"
                      />
                      Add Extra Bed
                    </label>
                    {newInvHasExtraBed && (
                      <span className="text-[10px] font-mono font-bold text-luxury-gold-700">
                        ₹{((newInvExtraBedCount * newInvExtraBedRate * calcNightsCount(newInvCheckInDate, newInvCheckOutDate)) || 0).toLocaleString()}
                      </span>
                    )}
                  </div>

                  {newInvHasExtraBed && (
                    <div className="grid grid-cols-2 gap-2 pt-1 border-t border-luxury-brown-200/60">
                      <div>
                        <span className="text-[10px] font-mono text-luxury-brown-500 block">Bed Quantity</span>
                        <input
                          type="number"
                          min={1}
                          max={5}
                          value={newInvExtraBedCount}
                          onChange={(e) => setNewInvExtraBedCount(parseInt(e.target.value) || 1)}
                          className="w-full px-2 py-1 border rounded bg-white text-xs font-mono"
                        />
                      </div>
                      <div>
                        <span className="text-[10px] font-mono text-luxury-brown-500 block">Price / Bed (₹)</span>
                        <input
                          type="number"
                          min={0}
                          value={newInvExtraBedRate}
                          onChange={(e) => setNewInvExtraBedRate(parseFloat(e.target.value) || 500)}
                          className="w-full px-2 py-1 border rounded bg-white text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* GST Slab, Advance & Invoice Type */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">
                    GST Invoice Option
                  </label>
                  <label
                    className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs font-mono font-bold cursor-pointer select-none transition-all ${
                      newInvGstRate > 0
                        ? 'bg-emerald-50 text-emerald-900 border-emerald-400'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={newInvGstRate > 0}
                      onChange={(e) =>
                        setNewInvGstRate(
                          e.target.checked
                            ? configuredDefaultGst > 0
                              ? configuredDefaultGst
                              : 5
                            : 0
                        )
                      }
                      className="w-4 h-4 accent-emerald-700 rounded cursor-pointer"
                    />
                    <span>
                      GST Invoice ({newInvGstRate > 0 ? `${newInvGstRate}% Applied` : 'Without GST'})
                    </span>
                  </label>
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Advance Paid (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newInvAdvancePaid}
                    onChange={(e) => setNewInvAdvancePaid(parseFloat(e.target.value) || 0)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-emerald-700"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Invoice Type</label>
                  <select
                    value={newInvType}
                    onChange={(e) => setNewInvType(e.target.value as any)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 bg-white rounded-lg text-xs font-serif font-bold"
                  >
                    <option value="Tax Invoice">Tax Invoice (Official GST)</option>
                    <option value="Booking Invoice">Booking Confirmation Invoice</option>
                    <option value="Proforma Invoice">Proforma Estimate</option>
                  </select>
                </div>
              </div>

              {/* Discount & Payment Method */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Discount / Concession (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={newInvDiscount}
                    onChange={(e) => setNewInvDiscount(parseFloat(e.target.value) || 0)}
                    placeholder="0"
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-[11px] font-mono text-luxury-brown-600 block uppercase font-bold">Payment Method</label>
                  <select
                    value={newInvPaymentMethod}
                    onChange={(e) => {
                      const v = e.target.value as any;
                      if (v === 'Hybrid') {
                        setNewInvHybridRows(createInitialHybridRows(Number(newInvAdvancePaid) || 0, ['Cash', 'UPI', 'Card', 'Online']));
                      }
                      setNewInvPaymentMethod(v);
                    }}
                    className="w-full px-3 py-2 border border-luxury-brown-200 bg-white rounded-lg text-xs"
                  >
                    <option value="UPI">UPI / QR Code</option>
                    <option value="Cash">Cash at Desk</option>
                    <option value="Card">Credit / Debit Card</option>
                    <option value="Online">Online / Bank Wire</option>
                    <option value="Hybrid">⇄ Hybrid / Split Payment</option>
                  </select>
                </div>
              </div>
              {newInvPaymentMethod === 'Hybrid' && (
                <HybridSplitPaymentBox
                  rows={newInvHybridRows}
                  onChange={(rows) => {
                    setNewInvHybridRows(rows);
                    const sum = Math.round(rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0) * 100) / 100;
                    setNewInvAdvancePaid(sum);
                  }}
                  modes={['Cash', 'UPI', 'Card', 'Online']}
                  targetAmount={Number(newInvAdvancePaid) || 0}
                  compact
                />
              )}

              {/* Live Calculation Preview Card (via single calculateBill() engine) */}
              {(() => {
                const n = calcNightsCount(newInvCheckInDate, newInvCheckOutDate) || 1;
                const eb = newInvHasExtraBed ? (newInvExtraBedCount * newInvExtraBedRate * n) : 0;
                const previewCharges: BillCharge[] = [
                  ...(newInvRoomCharges > 0
                    ? [{ id: 'prev-room', kind: 'room' as const, description: 'Room Charges', amount: newInvRoomCharges, nights: n, roomNumber: newInvRoomNumber || '101' }]
                    : []),
                  ...(eb > 0
                    ? [{ id: 'prev-eb', kind: 'extra_bed' as const, description: 'Extra Bed Charges', amount: eb, roomNumber: newInvRoomNumber || '101' }]
                    : []),
                  ...(Number(newInvExtraPersonCharges) > 0
                    ? [{ id: 'prev-ep', kind: 'extra_person' as const, description: 'Extra Person Charges', amount: Number(newInvExtraPersonCharges), roomNumber: newInvRoomNumber || '101' }]
                    : []),
                ];
                const previewBill = calculateBill({
                  charges: previewCharges,
                  payments:
                    newInvAdvancePaid > 0
                      ? [{ id: 'prev-adv', amount: newInvAdvancePaid, method: newInvPaymentMethod }]
                      : [],
                  discount: newInvDiscount,
                  gstEnabled: newInvGstRate > 0,
                  settings: {
                    ...billSettings,
                    roomGstRate: newInvGstRate > 0 ? newInvGstRate : 0,
                    foodGstRate: newInvGstRate > 0 ? billSettings.foodGstRate || newInvGstRate : 0,
                    roomRateIncludesGst: false,
                  },
                });
                const sub = previewBill.taxableAmount;
                const tax = previewBill.totalTax;
                const grand = previewBill.grandTotal;
                const bal = previewBill.balance;

                return (
                  <div className="bg-luxury-brown-950 text-white p-4 rounded-xl font-mono text-xs border border-luxury-gold-500/20 space-y-2">
                    <div className="flex justify-between border-b border-white/10 pb-2 mb-2 font-serif font-bold text-luxury-gold-300">
                      <span>Calculated Invoice Summary</span>
                      <span className="font-mono text-xs">{n} Night(s) Stay</span>
                    </div>

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[11px]">
                      <div>
                        <span className="text-luxury-brown-300 block text-[9px] uppercase">Taxable Subtotal</span>
                        <span className="text-white font-bold">₹{sub.toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-luxury-brown-300 block text-[9px] uppercase">
                          CGST + SGST = Total GST ({newInvGstRate}%)
                        </span>
                        <span className="text-luxury-gold-300 font-bold">
                          ₹{previewBill.cgst.toLocaleString('en-IN')} + ₹{previewBill.sgst.toLocaleString('en-IN')} = ₹{tax.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div>
                        <span className="text-luxury-brown-300 block text-[9px] uppercase">Grand Total Bill</span>
                        <span className="text-white font-bold text-sm">₹{grand.toLocaleString('en-IN')}</span>
                      </div>
                      <div>
                        <span className="text-luxury-brown-300 block text-[9px] uppercase">Balance Pending</span>
                        <span className={`font-bold text-sm ${bal > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                          {bal > 0 ? `₹${bal.toLocaleString('en-IN')} Due` : '₹0 (Paid)'}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Actions */}
              <div className="pt-3 border-t border-luxury-brown-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsBookingInvoiceModalOpen(false)}
                  className="px-4 py-2 border rounded-lg font-bold text-luxury-brown-700 bg-white hover:bg-luxury-beige-100 transition-colors cursor-pointer text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-gradient-to-r from-luxury-gold-500 to-luxury-gold-400 hover:from-luxury-gold-400 hover:to-luxury-gold-300 text-luxury-brown-950 font-bold rounded-lg shadow-md transition-all active:scale-98 cursor-pointer text-xs flex items-center gap-1.5"
                >
                  <Receipt className="w-4 h-4" /> Generate & Save Official Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
