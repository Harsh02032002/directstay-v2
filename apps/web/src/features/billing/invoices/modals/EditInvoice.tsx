import React from 'react';
import { r2 } from '@directstay/shared/billing/billCalculator';
import { Plus, Trash2, X } from 'lucide-react';
import type { ScreenModel } from '../types';
import { getTodayIst } from '@directstay/shared/dates/reportingDates';

export default function EditInvoice({ model }: { model: ScreenModel }) {
  const {
    editingInvoice, setEditingInvoice, handleSaveEditedInvoice, editInvGuestName, setEditInvGuestName,
    editInvMobile, setEditInvMobile, editInvRoomNumber, setEditInvRoomNumber, editInvCheckInDate,
    setEditInvCheckInDate, editInvCheckOutDate, setEditInvCheckOutDate, editInvRoomCharges,
    setEditInvRoomCharges, editInvExtraBedCharges, setEditInvExtraBedCharges, editInvExtraPersonCharges,
    setEditInvExtraPersonCharges, editInvFoodCharges, setEditInvFoodCharges, editInvServiceCharges,
    setEditInvServiceCharges, editInvDiscount, setEditInvDiscount, editInvGstRate,
    handleOpenSeparateInvoiceModalFrom, editInvAdvancePaid, setEditInvAdvancePaid, editInvPaymentRows,
    setEditInvPaymentRows, editInvIsPaid, setEditInvIsPaid,
  } = model;

  return (
    <>
      {editingInvoice && (
        <div className="fixed inset-0 z-50 overflow-y-auto flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="relative bg-white rounded-2xl border border-luxury-brown-200 shadow-2xl max-w-2xl w-full overflow-hidden no-print flex flex-col max-h-[92vh]">
            <div className="bg-[color:var(--ds-primary,#17120F)] text-white p-5 flex justify-between items-center border-b border-[color:var(--ds-accent,#C49A3A)]/30">
              <div>
                <h3 className="text-base font-serif font-bold text-[color:var(--ds-accent,#C49A3A)]">
                  Edit Invoice — {editingInvoice.invoiceNumber}
                </h3>
                <p className="text-[11px] text-slate-300 font-mono">
                  Modify Guest Details, Charges, Discount, or Payment Status (GST mode is locked on generated invoices)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingInvoice(null)}
                className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedInvoice} className="p-6 overflow-y-auto space-y-4 flex-1 text-xs text-[#263449]">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Guest Full Name *</label>
                  <input
                    type="text"
                    required
                    value={editInvGuestName}
                    onChange={e => setEditInvGuestName(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Mobile Number</label>
                  <input
                    type="text"
                    value={editInvMobile}
                    onChange={e => setEditInvMobile(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Room Number</label>
                  <input
                    type="text"
                    value={editInvRoomNumber}
                    onChange={e => setEditInvRoomNumber(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Check-In Date</label>
                  <input
                    type="date"
                    value={editInvCheckInDate}
                    onChange={e => setEditInvCheckInDate(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Check-Out Date</label>
                  <input
                    type="date"
                    value={editInvCheckOutDate}
                    onChange={e => setEditInvCheckOutDate(e.target.value)}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">1. Room Rent Total (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvRoomCharges}
                    onChange={e => setEditInvRoomCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono font-bold text-[#263449]"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">2. Extra Bed / Mattress (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvExtraBedCharges}
                    onChange={e => setEditInvExtraBedCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Extra Person / Guest Charges (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvExtraPersonCharges}
                    onChange={e => setEditInvExtraPersonCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">3. Food / Restaurant (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvFoodCharges}
                    onChange={e => setEditInvFoodCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">4. Water / Laundry / Services (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvServiceCharges}
                    onChange={e => setEditInvServiceCharges(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Less: Discount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvDiscount}
                    onChange={e => setEditInvDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono font-bold text-rose-700"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">
                    Locked GST Tax Mode (Immutable After Generation)
                  </label>
                  <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-[11px] font-mono font-bold border ${
                          editInvGstRate > 0
                            ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                            : 'bg-amber-100 text-amber-900 border-amber-300'
                        }`}
                      >
                        🔒 {editInvGstRate > 0 ? `With GST (${editInvGstRate}%)` : 'No GST (0% Bill)'}
                      </span>
                      <p className="text-[10px] text-amber-900">
                        GST / No-GST cannot be edited on this invoice. Create a separate invoice if needed.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const src = editingInvoice;
                        setEditingInvoice(null);
                        handleOpenSeparateInvoiceModalFrom(src, true);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#263449] hover:bg-[#1a2433] text-white text-[11px] font-mono font-bold cursor-pointer shrink-0"
                    >
                      + Separate Invoice ({editInvGstRate > 0 ? 'No GST' : 'With GST'})
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block font-mono font-bold uppercase text-[10px] mb-1">Advance / Paid Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={editInvAdvancePaid}
                    onChange={e => setEditInvAdvancePaid(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-3 py-2 border border-luxury-brown-200 rounded-lg bg-white font-mono font-bold text-emerald-700"
                  />
                </div>
              </div>

              {/* Point 4: Date-Wise & Mode-Wise Payment Schedule inside Edit Bill Modal */}
              <div className="p-3.5 rounded-xl bg-[#FDF8ED] border border-[color:var(--ds-accent,#C49A3A)]/50 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="block font-mono font-bold uppercase text-[10.5px] text-[#263449]">
                      Date-Wise &amp; Mode-Wise Payment Entries
                    </span>
                    <span className="text-[10px] text-slate-600">
                      Add one row per payment date &amp; mode (e.g. Cash on Day 1, UPI on Day 2).
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nextRows = [
                        ...editInvPaymentRows,
                        {
                          id: `pay-row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                          date: getTodayIst(),
                          paymentMethod: 'Cash',
                          amount: '' as number | '',
                          referenceNo: '',
                          notes: '',
                        },
                      ];
                      setEditInvPaymentRows(nextRows);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Payment Row
                  </button>
                </div>

                {editInvPaymentRows.length === 0 ? (
                  <p className="text-[11px] italic text-slate-500">
                    No dated payment rows yet. Click &quot;+ Add Payment Row&quot; to record Date-wise &amp; Mode-wise receipts.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {editInvPaymentRows.map((row, idx) => (
                      <div key={row.id} className="grid grid-cols-12 gap-1.5 items-center bg-white p-2 rounded-lg border border-slate-200">
                        <input
                          type="date"
                          value={row.date}
                          onChange={e => {
                            const updated = editInvPaymentRows.map((r, i) => (i === idx ? { ...r, date: e.target.value } : r));
                            setEditInvPaymentRows(updated);
                          }}
                          className="col-span-3 px-2 py-1 border border-slate-300 rounded font-mono text-[11px] font-bold"
                        />
                        <select
                          value={row.paymentMethod}
                          onChange={e => {
                            const updated = editInvPaymentRows.map((r, i) => (i === idx ? { ...r, paymentMethod: e.target.value } : r));
                            setEditInvPaymentRows(updated);
                          }}
                          className="col-span-3 px-2 py-1 border border-slate-300 rounded text-[11px] font-bold bg-white"
                        >
                          <option value="Cash">Cash</option>
                          <option value="UPI">UPI</option>
                          <option value="Card">Card</option>
                          <option value="Bank Transfer">Bank Transfer</option>
                          <option value="Cheque">Cheque</option>
                          <option value="Online">Online</option>
                        </select>
                        <input
                          type="number"
                          min="0"
                          placeholder="₹ Amount"
                          value={row.amount}
                          onChange={e => {
                            const v = e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0);
                            const updated = editInvPaymentRows.map((r, i) => (i === idx ? { ...r, amount: v } : r));
                            setEditInvPaymentRows(updated);
                            setEditInvAdvancePaid(r2(updated.reduce((s, r) => s + Number(r.amount || 0), 0)));
                          }}
                          className="col-span-3 px-2 py-1 border border-slate-300 rounded font-mono text-[11px] font-bold text-emerald-800"
                        />
                        <input
                          type="text"
                          placeholder="UTR / Note"
                          value={row.referenceNo || ''}
                          onChange={e => {
                            const updated = editInvPaymentRows.map((r, i) => (i === idx ? { ...r, referenceNo: e.target.value } : r));
                            setEditInvPaymentRows(updated);
                          }}
                          className="col-span-2 px-2 py-1 border border-slate-300 rounded text-[11px]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const updated = editInvPaymentRows.filter((_, i) => i !== idx);
                            setEditInvPaymentRows(updated);
                            setEditInvAdvancePaid(r2(updated.reduce((s, r) => s + Number(r.amount || 0), 0)));
                          }}
                          className="col-span-1 flex items-center justify-center p-1 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Delete row"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-between pt-1 border-t border-[#E6DCCF] text-[11px]">
                  <span className="font-mono font-bold text-slate-700">
                    Total Dated Receipts: ₹{r2(editInvPaymentRows.reduce((s, r) => s + Number(r.amount || 0), 0)).toLocaleString('en-IN')}
                  </span>
                  <label className="inline-flex items-center gap-1.5 font-bold text-emerald-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editInvIsPaid}
                      onChange={e => setEditInvIsPaid(e.target.checked)}
                      className="rounded text-emerald-600"
                    />
                    <span>Mark Bill as Fully Paid (₹0 Due)</span>
                  </label>
                </div>
              </div>

              {/* Live Preview in Edit Invoice Modal */}
              {(() => {
                const sub = (Number(editInvRoomCharges) || 0) + (Number(editInvExtraBedCharges) || 0) + (Number(editInvExtraPersonCharges) || 0) + (Number(editInvFoodCharges) || 0) + (Number(editInvServiceCharges) || 0);
                const disc = Number(editInvDiscount) || 0;
                const taxable = Math.max(0, sub - disc);
                const gstAmt = editInvGstRate > 0 ? parseFloat(((taxable * editInvGstRate) / 100).toFixed(2)) : 0;
                const grand = parseFloat((taxable + gstAmt).toFixed(2));
                const rowsTotal = r2(editInvPaymentRows.reduce((s, r) => s + Number(r.amount || 0), 0));
                const paid = editInvIsPaid ? grand : (editInvPaymentRows.length > 0 ? rowsTotal : (Number(editInvAdvancePaid) || 0));
                const due = editInvIsPaid ? 0 : Math.max(0, parseFloat((grand - paid).toFixed(2)));
                return (
                  <div className="bg-[#FDF8ED] text-[color:var(--ds-primary,#17120F)] border border-[color:var(--ds-accent,#C49A3A)]/50 p-3.5 rounded-xl font-mono text-[11px] grid grid-cols-2 sm:grid-cols-4 gap-2">
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">Subtotal</span>
                      <span className="font-bold">₹{sub.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">
                        CGST + SGST = GST ({editInvGstRate}%)
                      </span>
                      <span className="font-bold text-amber-800">
                        ₹{parseFloat((gstAmt / 2).toFixed(2))} + ₹{parseFloat((gstAmt / 2).toFixed(2))} = ₹{gstAmt}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">Grand Total Bill</span>
                      <span className="font-bold text-sm">₹{grand.toLocaleString()}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[9px] uppercase">Net Balance Due</span>
                      <span className={`font-bold text-sm ${due > 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                        {due > 0 ? `₹${due.toLocaleString()} Due` : '₹0 (Paid)'}
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div className="pt-3 border-t border-luxury-brown-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingInvoice(null)}
                  className="px-4 py-2 border border-luxury-brown-200 rounded-lg font-bold text-[#263449] bg-white hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[color:var(--ds-accent,#C49A3A)] hover:bg-[#a8822d] text-white font-bold rounded-lg shadow cursor-pointer"
                >
                  Save Updated Invoice
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
