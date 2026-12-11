import React from 'react';
import { PaymentMethod } from '@directstay/shared/types/pms';
import type { ScreenModel } from '../types';

export default function ReservationPayments({ model }: { model: ScreenModel }) {
  const {
    bookingGstMode, bookingGstRate, configuredDefaultGst, setBookingGstMode, setBookingGstRate,
    bookingPrice, editingBooking, invoices, isHybridAdvance, paymentMethod, setIsHybridAdvance,
    setPaymentMethod, advanceSplitRows, setAdvanceAmount, bookingStatus, setBookingStatus,
    setAdvanceSplitRows, advanceAmount, transactionId, setTransactionId, voucherNumber, setVoucherNumber,
    totalPayableWithGst, calculatedBookingGst, pendingAmount,
  } = model;

  return (
    <>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  {/* 3-Way GST Billing Mode Selector */}
                  <div className="bg-[#FFFDF7] border border-luxury-brown-200 rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-mono uppercase font-bold text-luxury-brown-900 block">
                        GST Billing Mode *
                      </label>
                      <span className={`text-[10px] font-mono font-bold px-2.5 py-0.5 rounded border ${
                        bookingGstMode === 'non_gst'
                          ? 'bg-amber-100 text-amber-900 border-amber-300'
                          : bookingGstMode === 'including_gst'
                          ? 'bg-blue-100 text-blue-900 border-blue-300'
                          : 'bg-emerald-100 text-emerald-900 border-emerald-300'
                      }`}>
                        {bookingGstMode === 'non_gst'
                          ? 'Non-GST (0% Bill of Supply)'
                          : bookingGstMode === 'including_gst'
                          ? `Including GST (${bookingGstRate || configuredDefaultGst || 5}%)`
                          : `GST Extra (+${bookingGstRate || configuredDefaultGst || 5}%)`}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setBookingGstMode('non_gst');
                          setBookingGstRate(0);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          bookingGstMode === 'non_gst'
                            ? 'bg-amber-100 border-[color:var(--ds-accent,#C49A3A)] text-amber-950 font-bold shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">1. Non-GST (0%)</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">Bill of Supply • No Tax</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingGstMode('gst_extra');
                          setBookingGstRate(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          bookingGstMode === 'gst_extra'
                            ? 'bg-emerald-100 border-emerald-500 text-emerald-950 font-bold shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">2. GST Extra (+{configuredDefaultGst > 0 ? configuredDefaultGst : 5}%)</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">Rate + GST Added on Top</div>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setBookingGstMode('including_gst');
                          setBookingGstRate(configuredDefaultGst > 0 ? configuredDefaultGst : 5);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                          bookingGstMode === 'including_gst'
                            ? 'bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="text-xs font-bold">3. Including GST ({configuredDefaultGst > 0 ? configuredDefaultGst : 5}%)</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">Tariff Includes GST (Net ₹{bookingPrice || 0})</div>
                      </button>
                    </div>
                  </div>
                  {editingBooking && invoices?.some(inv => inv.bookingId === editingBooking.id && !inv.isSeparateInvoice) && (
                    <div className="px-2.5 py-1.5 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 font-medium">
                      🔒 An invoice is already generated for this booking. GST on an existing invoice cannot be edited — if a different GST mode is needed, generate a separate invoice.
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-extrabold uppercase text-[#263449]">
                      Advance — Payment Mode &amp; Rupees
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Payment Mode</label>
                      <div className="flex flex-wrap gap-1.5">
                        {(['Cash', 'UPI', 'Card', 'Bank Transfer', 'Voucher'] as PaymentMethod[]).map((pm) => {
                          const checked = !isHybridAdvance && paymentMethod === pm;
                          return (
                            <button
                              type="button"
                              key={pm}
                              onClick={() => {
                                setIsHybridAdvance(false);
                                setPaymentMethod(pm);
                              }}
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                                checked ? 'bg-[#FBF4E0] !text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)] ring-1 ring-[color:var(--ds-accent,#C49A3A)]' : 'bg-white !text-slate-700 border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <span>{pm === 'Bank Transfer' ? 'Bank' : pm}</span>
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => {
                            setIsHybridAdvance(true);
                            const sum = advanceSplitRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
                            setAdvanceAmount(sum);
                            if (bookingStatus !== 'Cancelled') {
                              setBookingStatus(sum > 0 ? 'Confirmed' : 'In Process');
                            }
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-all ${
                            isHybridAdvance
                              ? 'bg-[#FBF4E0] !text-[color:var(--ds-primary,#17120F)] border-[color:var(--ds-accent,#C49A3A)] ring-1 ring-[color:var(--ds-accent,#C49A3A)]'
                              : 'bg-white !text-slate-700 border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <span>⇄ Hybrid / Split</span>
                        </button>
                      </div>
                    </div>

                    {isHybridAdvance ? (
                      <div className="p-3 rounded-xl bg-[#FFFCF5] border border-[#E7E0D2] space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className="text-xs font-bold text-luxury-brown-950 block">
                              Hybrid Advance — Collect by Multiple Methods
                            </span>
                            <span className="text-[10.5px] text-slate-500">
                              Example: Cash ₹2,000 + UPI ₹3,000
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setAdvanceSplitRows(prev => [
                                ...prev,
                                { id: `adv-sp-${Date.now()}`, method: 'UPI', amount: '', ref: '' },
                              ])
                            }
                            className="px-2.5 py-1 rounded-lg border border-luxury-brown-300 bg-white hover:bg-amber-50 text-[11px] font-bold text-luxury-brown-900 cursor-pointer"
                          >
                            + Add Method
                          </button>
                        </div>

                        <div className="space-y-2">
                          {advanceSplitRows.map((row) => (
                            <div
                              key={row.id}
                              className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end bg-white p-2 rounded-lg border border-slate-200"
                            >
                              <div className="sm:col-span-4 space-y-0.5">
                                <label className="text-[9.5px] font-mono uppercase font-bold text-slate-600 block">
                                  Method
                                </label>
                                <select
                                  value={row.method}
                                  onChange={(e) => {
                                    const next = advanceSplitRows.map(r =>
                                      r.id === row.id ? { ...r, method: e.target.value as PaymentMethod } : r
                                    );
                                    setAdvanceSplitRows(next);
                                  }}
                                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-bold bg-white text-slate-900"
                                >
                                  <option value="Cash">Cash</option>
                                  <option value="UPI">UPI</option>
                                  <option value="Card">Card</option>
                                  <option value="Bank Transfer">Bank Transfer</option>
                                  <option value="Online">Online</option>
                                </select>
                              </div>
                              <div className="sm:col-span-3 space-y-0.5">
                                <label className="text-[9.5px] font-mono uppercase font-bold text-slate-600 block">
                                  Received (₹)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  step="any"
                                  value={row.amount}
                                  placeholder="0"
                                  onChange={(e) => {
                                    const val = e.target.value === '' ? '' : Math.max(0, parseFloat(e.target.value) || 0);
                                    const next = advanceSplitRows.map(r =>
                                      r.id === row.id ? { ...r, amount: val } : r
                                    );
                                    setAdvanceSplitRows(next);
                                    const sum = Math.round(next.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
                                    setAdvanceAmount(sum);
                                    if (bookingStatus !== 'Cancelled') {
                                      setBookingStatus(sum > 0 ? 'Confirmed' : 'In Process');
                                    }
                                  }}
                                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono font-bold bg-white text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-4 space-y-0.5">
                                <label className="text-[9.5px] font-mono uppercase font-bold text-slate-600 block">
                                  Reference / UTR (Optional)
                                </label>
                                <input
                                  type="text"
                                  value={row.ref}
                                  placeholder="Receipt / UTR"
                                  onChange={(e) => {
                                    const next = advanceSplitRows.map(r =>
                                      r.id === row.id ? { ...r, ref: e.target.value } : r
                                    );
                                    setAdvanceSplitRows(next);
                                  }}
                                  className="w-full px-2 py-1.5 border border-slate-200 rounded-lg text-xs font-mono bg-white text-slate-900"
                                />
                              </div>
                              <div className="sm:col-span-1 flex justify-end">
                                {advanceSplitRows.length > 2 && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const next = advanceSplitRows.filter(r => r.id !== row.id);
                                      setAdvanceSplitRows(next);
                                      const sum = Math.round(next.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
                                      setAdvanceAmount(sum);
                                      if (bookingStatus !== 'Cancelled') {
                                        setBookingStatus(sum > 0 ? 'Confirmed' : 'In Process');
                                      }
                                    }}
                                    className="px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-bold hover:bg-rose-100 cursor-pointer"
                                    title="Remove payment method"
                                  >
                                    ✕
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-emerald-50/70 border border-emerald-200 text-xs font-mono">
                          <span className="text-slate-700 font-semibold">Combined Advance Received</span>
                          <strong className="text-emerald-800 text-sm">₹{advanceAmount.toLocaleString('en-IN')}</strong>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Advance Rupees (₹)</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={advanceAmount}
                            onFocus={(e) => e.target.select()}
                            onChange={(e) => {
                              const adv = Math.max(0, parseFloat(e.target.value) || 0);
                              setAdvanceAmount(adv);
                              if (bookingStatus !== 'Cancelled') {
                                setBookingStatus(adv > 0 ? 'Confirmed' : 'In Process');
                              }
                            }}
                            placeholder="0"
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono font-bold bg-white text-luxury-brown-900"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Reference / Transaction ID (Optional)</label>
                          <input
                            type="text"
                            value={transactionId}
                            onChange={(e) => setTransactionId(e.target.value)}
                            placeholder="Optional receipt or UTR reference"
                            className="w-full px-3 py-1.5 border border-luxury-brown-200 rounded-lg text-xs font-mono bg-white text-luxury-brown-900"
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {paymentMethod === 'Voucher' && (
                    <div className="space-y-1">
                      <label className="text-[10px] font-mono text-slate-600 block uppercase font-bold">Voucher No.</label>
                      <input
                        type="text"
                        value={voucherNumber}
                        onChange={(e) => setVoucherNumber(e.target.value)}
                        placeholder="Enter Agency / Corporate Voucher No."
                        className="w-full px-3 py-1.5 border border-slate-200 rounded-lg text-xs font-mono bg-white"
                      />
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200 text-xs font-mono">
                    <span className="text-slate-600">
                      Total Payable: <strong className="text-slate-900">₹{totalPayableWithGst.toLocaleString('en-IN')}</strong>
                      {bookingGstMode === 'including_gst'
                        ? ` (Tariff incl. ₹${calculatedBookingGst.toLocaleString('en-IN')} GST)`
                        : bookingGstMode !== 'non_gst' && bookingGstRate > 0
                        ? ` (incl. ₹${calculatedBookingGst.toLocaleString('en-IN')} GST)`
                        : ' (Without GST)'}
                    </span>
                    <span className={pendingAmount > 0 ? 'text-rose-700 font-bold' : 'text-emerald-700 font-bold'}>
                      Balance Due: ₹{pendingAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
    </>
  );
}
